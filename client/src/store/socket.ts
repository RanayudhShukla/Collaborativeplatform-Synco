import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import type { ActiveUserPresence, Message, Activity, Notification } from '../shared/types';
import { useWorkspaceStore } from './workspace';

interface SocketState {
  socket: Socket | null;
  activeUsers: ActiveUserPresence[];
  docUsers: ActiveUserPresence[];
  typingUsers: { userId: string; name: string }[];
  connectSocket: (token: string) => void;
  disconnectSocket: () => void;
  joinWorkspaceRoom: (workspaceId: string) => void;
  leaveWorkspaceRoom: (workspaceId: string) => void;
  joinDocumentRoom: (documentId: string) => void;
  leaveDocumentRoom: (documentId: string) => void;
}

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  activeUsers: [],
  docUsers: [],
  typingUsers: [],

  connectSocket: (token) => {
    if (get().socket) return;

    const socketInstance = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
    });

    socketInstance.on('connect', () => {
      console.log('[Socket] Connected to server');
    });

    // Real-Time Event Handlers
    socketInstance.on('workspace_users', (users: ActiveUserPresence[]) => {
      set({ activeUsers: users });
    });

    socketInstance.on('document_users', (users: ActiveUserPresence[]) => {
      set({ docUsers: users });
    });

    socketInstance.on('new_message', (message: Message) => {
      useWorkspaceStore.getState().addMessage(message);
    });

    socketInstance.on('message_seen_update', (payload: { messageId: string; seenBy: string[] }) => {
      useWorkspaceStore.getState().updateMessageSeen(payload.messageId, payload.seenBy);
    });

    socketInstance.on('new_activity', (activity: Activity) => {
      useWorkspaceStore.getState().addActivity(activity);
    });

    socketInstance.on('new_notification', (notification: Notification) => {
      useWorkspaceStore.getState().addNotification(notification);
      // Trigger browser notification if allowed
      if (typeof window !== 'undefined' && Notification.permission === 'granted') {
        new window.Notification(`New event in SynCo`, {
          body: `${notification.sender.name} triggered a new notification.`,
        });
      }
    });

    socketInstance.on('typing_chat_update', (payload: { userId: string; name: string; isTyping: boolean }) => {
      set((state) => {
        if (payload.isTyping) {
          if (state.typingUsers.some((u) => u.userId === payload.userId)) return state;
          return { typingUsers: [...state.typingUsers, { userId: payload.userId, name: payload.name }] };
        } else {
          return { typingUsers: state.typingUsers.filter((u) => u.userId !== payload.userId) };
        }
      });
    });

    socketInstance.on('disconnect', () => {
      console.log('[Socket] Disconnected from server');
    });

    set({ socket: socketInstance });
  },

  disconnectSocket: () => {
    const s = get().socket;
    if (s) {
      s.disconnect();
      set({ socket: null, activeUsers: [], docUsers: [], typingUsers: [] });
    }
  },

  joinWorkspaceRoom: (workspaceId) => {
    const s = get().socket;
    if (s) {
      s.emit('join_workspace', workspaceId);
    }
  },

  leaveWorkspaceRoom: (workspaceId) => {
    const s = get().socket;
    if (s) {
      s.emit('leave_workspace', workspaceId);
      set({ activeUsers: [] });
    }
  },

  joinDocumentRoom: (documentId) => {
    const s = get().socket;
    if (s) {
      s.emit('join_document', documentId);
    }
  },

  leaveDocumentRoom: (documentId) => {
    const s = get().socket;
    if (s) {
      s.emit('leave_document', documentId);
      set({ docUsers: [] });
    }
  },
}));
