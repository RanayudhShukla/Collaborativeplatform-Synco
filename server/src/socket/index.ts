import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { UserModel } from '../models/User';
import { DocumentModel } from '../models/Document';
import { MessageModel } from '../models/Message';
import { ActivityModel } from '../models/Activity';
import { NotificationModel } from '../models/Notification';
import { applyOperations, crdtToText } from '../../../shared/src/crdt';
import { ActiveUserPresence, CRDTOperation } from '../../../shared/src/types';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_access_token_key_12345';

// In-memory active presence lists
// workspaceId -> ActiveUserPresence[]
const workspacePresence = new Map<string, ActiveUserPresence[]>();

// userId -> Set of Socket IDs (for notifications, mentions)
const userSockets = new Map<string, Set<string>>();

const CLIENT_COLORS = [
  '#3B82F6', // Vibrant Blue
  '#10B981', // Emerald Green
  '#F59E0B', // Amber Gold
  '#EF4444', // Coral Red
  '#8B5CF6', // Indigo Purple
  '#EC4899', // Hot Pink
  '#06B6D4', // Electric Cyan
  '#F97316', // Sunset Orange
];

function getUserColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % CLIENT_COLORS.length;
  return CLIENT_COLORS[index];
}

export const setupSocket = (io: Server): void => {
  // Middleware to authenticate socket connections via JWT
  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

    if (!token) {
      return next(new Error('Authentication failed: Token missing'));
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string; name: string };
      socket.data.user = decoded;
      next();
    } catch (err) {
      next(new Error('Authentication failed: Token invalid'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user;
    if (!user) return;

    console.log(`[Socket] User connected: ${user.name} (${user.id}) [Socket ID: ${socket.id}]`);

    // Track user socket ID
    if (!userSockets.has(user.id)) {
      userSockets.set(user.id, new Set());
    }
    userSockets.get(user.id)?.add(socket.id);

    // Track active variables
    let currentWorkspaceId: string | null = null;
    let currentDocumentId: string | null = null;

    // Join Workspace Room
    socket.on('join_workspace', async (workspaceId: string) => {
      // Leave previous workspace if any
      if (currentWorkspaceId) {
        socket.leave(`workspace:${currentWorkspaceId}`);
        removePresence(currentWorkspaceId, user.id);
        broadcastPresence(io, currentWorkspaceId);
      }

      currentWorkspaceId = workspaceId;
      socket.join(`workspace:${workspaceId}`);

      // Add to presence list
      const userDoc = await UserModel.findById(user.id);
      const presence: ActiveUserPresence = {
        userId: user.id,
        name: user.name,
        email: user.email,
        avatar: userDoc?.avatar || '',
        color: getUserColor(user.id),
        status: 'online',
        joinedAt: new Date().toISOString(),
      };

      if (!workspacePresence.has(workspaceId)) {
        workspacePresence.set(workspaceId, []);
      }
      
      const list = workspacePresence.get(workspaceId) || [];
      if (!list.some((u) => u.userId === user.id)) {
        list.push(presence);
      }
      workspacePresence.set(workspaceId, list);

      broadcastPresence(io, workspaceId);
      console.log(`[Socket] User ${user.name} joined workspace: ${workspaceId}`);
    });

    // Leave Workspace Room
    socket.on('leave_workspace', (workspaceId: string) => {
      socket.leave(`workspace:${workspaceId}`);
      if (currentWorkspaceId === workspaceId) {
        currentWorkspaceId = null;
      }
      removePresence(workspaceId, user.id);
      broadcastPresence(io, workspaceId);
      console.log(`[Socket] User ${user.name} left workspace: ${workspaceId}`);
    });

    // Join Document Room
    socket.on('join_document', async (documentId: string) => {
      if (currentDocumentId) {
        socket.leave(`document:${currentDocumentId}`);
        updatePresenceDoc(currentWorkspaceId, user.id, undefined);
      }

      currentDocumentId = documentId;
      socket.join(`document:${documentId}`);

      // Update presence
      updatePresenceDoc(currentWorkspaceId, user.id, documentId);
      if (currentWorkspaceId) {
        broadcastPresence(io, currentWorkspaceId);
      }

      // Broadcast doc-specific presence list
      broadcastDocPresence(io, documentId);
      console.log(`[Socket] User ${user.name} viewing document: ${documentId}`);
    });

    // Leave Document Room
    socket.on('leave_document', (documentId: string) => {
      socket.leave(`document:${documentId}`);
      if (currentDocumentId === documentId) {
        currentDocumentId = null;
      }

      // Clear doc cursor details
      updatePresenceDoc(currentWorkspaceId, user.id, undefined);
      if (currentWorkspaceId) {
        broadcastPresence(io, currentWorkspaceId);
      }

      broadcastDocPresence(io, documentId);
      console.log(`[Socket] User ${user.name} closed document: ${documentId}`);
    });

    // Real-Time CRDT Document Edits
    socket.on('crdt_edit', async (payload: { documentId: string; operations: CRDTOperation[] }) => {
      const { documentId, operations } = payload;
      if (!documentId || !operations || operations.length === 0) return;

      // Broadcast changes instantly to all other users in the document room
      socket.to(`document:${documentId}`).emit('crdt_edit', { operations });

      // Persist CRDT operations in MongoDB (Auto-save)
      try {
        const doc = await DocumentModel.findById(documentId);
        if (doc) {
          doc.crdtState = applyOperations(doc.crdtState as any, operations) as any;
          doc.content = crdtToText(doc.crdtState as any);
          await doc.save();
        }
      } catch (err) {
        console.error(`[Socket CRDT Auto-save Error]`, err);
      }
    });

    // Cursor Movement
    socket.on('cursor_move', (payload: { documentId: string; range: { start: number; end: number } | null }) => {
      const { documentId, range } = payload;
      
      // Update cursor details in presence
      if (currentWorkspaceId) {
        const list = workspacePresence.get(currentWorkspaceId) || [];
        const index = list.findIndex((u) => u.userId === user.id);
        if (index !== -1) {
          list[index].cursor = range || undefined;
        }
      }

      // Broadcast cursor location to all other users editing this document
      socket.to(`document:${documentId}`).emit('cursor_update', {
        userId: user.id,
        range,
      });
    });

    // Typing Indicators
    socket.on('typing_chat', (payload: { workspaceId: string; isTyping: boolean }) => {
      socket.to(`workspace:${payload.workspaceId}`).emit('typing_chat_update', {
        userId: user.id,
        name: user.name,
        isTyping: payload.isTyping,
      });
    });

    socket.on('typing_editor', (payload: { documentId: string; isTyping: boolean }) => {
      socket.to(`document:${payload.documentId}`).emit('typing_editor_update', {
        userId: user.id,
        name: user.name,
        isTyping: payload.isTyping,
      });
    });

    // Real-Time Chat Message Handler
    socket.on('send_message', async (payload: { workspaceId: string; content: string; attachments?: any[] }) => {
      const { workspaceId, content, attachments } = payload;
      if (!workspaceId || (!content && (!attachments || attachments.length === 0))) return;

      try {
        const message = new MessageModel({
          content,
          workspace: workspaceId,
          sender: user.id,
          attachments,
        });

        await message.save();
        await message.populate('sender');

        // Broadcast message to workspace members
        io.to(`workspace:${workspaceId}`).emit('new_message', message as any);

        // Activity log
        const activity = new ActivityModel({
          action: 'CHAT_MESSAGE',
          user: user.id,
          workspace: workspaceId,
          metadata: { messagePreview: content.substring(0, 50) },
        });
        await activity.save();
        io.to(`workspace:${workspaceId}`).emit('new_activity', activity.populate('user') as any);

        // Handle Mentions (format: @Name)
        const mentionRegex = /@(\w+)/g;
        const matches = content.match(mentionRegex);
        if (matches) {
          for (const match of matches) {
            const userName = match.substring(1);
            const mentionedUser = await UserModel.findOne({ name: { $regex: new RegExp(`^${userName}$`, 'i') } });
            
            if (mentionedUser && mentionedUser.id !== user.id) {
              const notification = new NotificationModel({
                recipient: mentionedUser.id,
                sender: user.id,
                type: 'MENTION',
                workspace: { id: workspaceId, name: (await MessageModel.db.model('Workspace').findById(workspaceId))?.name || '' },
              });
              await notification.save();
              await notification.populate('sender');

              // Emit directly to recipient's socket sessions
              const targetSockets = userSockets.get(mentionedUser.id);
              if (targetSockets) {
                targetSockets.forEach((sId) => {
                  io.to(sId).emit('new_notification', notification as any);
                });
              }
            }
          }
        }
      } catch (err) {
        console.error('[Socket Chat Error]', err);
      }
    });

    // Message Seen Status update
    socket.on('seen_message', async (payload: { workspaceId: string; messageId: string }) => {
      const { workspaceId, messageId } = payload;
      try {
        const msg = await MessageModel.findById(messageId);
        if (msg && !msg.seenBy.includes(user.id as any)) {
          msg.seenBy.push(user.id as any);
          await msg.save();

          io.to(`workspace:${workspaceId}`).emit('message_seen_update', {
            messageId,
            seenBy: msg.seenBy as any,
          });
        }
      } catch (err) {
        console.error('[Socket Message Seen Error]', err);
      }
    });

    // Disconnect Handler
    socket.on('disconnect', () => {
      console.log(`[Socket] User disconnected: ${user.name} (${user.id})`);

      // Remove current socket ID
      const sockets = userSockets.get(user.id);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          userSockets.delete(user.id);
        }
      }

      // Cleanup workspace presence
      if (currentWorkspaceId) {
        removePresence(currentWorkspaceId, user.id);
        broadcastPresence(io, currentWorkspaceId);
      }

      // Cleanup document presence
      if (currentDocumentId) {
        broadcastDocPresence(io, currentDocumentId);
      }
    });
  });
};

// Presence helper utilities
const removePresence = (workspaceId: string, userId: string): void => {
  const list = workspacePresence.get(workspaceId) || [];
  const updatedList = list.filter((u) => u.userId !== userId);
  if (updatedList.length === 0) {
    workspacePresence.delete(workspaceId);
  } else {
    workspacePresence.set(workspaceId, updatedList);
  }
};

const updatePresenceDoc = (workspaceId: string | null, userId: string, docId?: string): void => {
  if (!workspaceId) return;
  const list = workspacePresence.get(workspaceId) || [];
  const index = list.findIndex((u) => u.userId === userId);
  if (index !== -1) {
    list[index].isEditing = docId || undefined;
    list[index].cursor = undefined; // reset cursor
  }
};

const broadcastPresence = (io: Server, workspaceId: string): void => {
  const list = workspacePresence.get(workspaceId) || [];
  io.to(`workspace:${workspaceId}`).emit('workspace_users', list);
};

const broadcastDocPresence = (io: Server, documentId: string): void => {
  // Find all users currently editing this document across all workspaces
  const docUsers: ActiveUserPresence[] = [];
  workspacePresence.forEach((users) => {
    users.forEach((u) => {
      if (u.isEditing === documentId) {
        docUsers.push(u);
      }
    });
  });
  io.to(`document:${documentId}`).emit('document_users', docUsers);
};
