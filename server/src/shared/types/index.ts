export type UserRole = 'admin' | 'editor' | 'viewer';

export interface UserSettings {
  theme: 'light' | 'dark';
  notifications: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  settings: UserSettings;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  user: User;
  role: UserRole;
}

export interface Workspace {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  inviteCode: string;
  owner: string; // User ID
  members: WorkspaceMember[];
  pinnedDocs: string[]; // Document IDs
  createdAt: string;
  updatedAt: string;
}

export interface CRDTPosition {
  pos: number[];
  siteId: string;
}

export interface CRDTChar {
  char: string;
  position: CRDTPosition;
}

export interface DocumentVersion {
  versionId: string;
  content: string;
  author: User;
  timestamp: string;
}

export interface Document {
  id: string;
  title: string;
  content: string;
  crdtState: CRDTChar[];
  workspace: string; // Workspace ID
  versions: DocumentVersion[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatAttachment {
  fileUrl: string;
  fileName: string;
  fileType: string;
}

export interface Message {
  id: string;
  content: string;
  workspace: string; // Workspace ID
  sender: User;
  attachments?: ChatAttachment[];
  seenBy: string[]; // User IDs
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: string;
  action: 'USER_JOINED' | 'USER_LEFT' | 'EDITED_DOCUMENT' | 'CREATED_WORKSPACE' | 'DELETED_WORKSPACE' | 'CREATED_DOCUMENT' | 'DELETED_DOCUMENT' | 'CHAT_MESSAGE';
  user: User;
  workspace: string; // Workspace ID
  document?: {
    id: string;
    title: string;
  };
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface Session {
  id: string;
  user: string;
  token: string;
  deviceInfo?: string;
  expiresAt: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  recipient: string;
  sender: User;
  type: 'WORKSPACE_INVITE' | 'MENTION' | 'DOCUMENT_UPDATED';
  workspace?: {
    id: string;
    name: string;
  };
  document?: {
    id: string;
    title: string;
  };
  read: boolean;
  createdAt: string;
}

export interface ActiveUserPresence {
  userId: string;
  name: string;
  email: string;
  avatar?: string;
  color: string;
  status: 'online' | 'offline';
  isEditing?: string; // Document ID if currently editing
  cursor?: {
    start: number;
    end: number;
  };
  joinedAt: string;
}

// Socket Events Payloads
export interface ClientToServerEvents {
  join_workspace: (workspaceId: string) => void;
  leave_workspace: (workspaceId: string) => void;
  join_document: (documentId: string) => void;
  leave_document: (documentId: string) => void;
  crdt_edit: (payload: { documentId: string; operations: CRDTOperation[] }) => void;
  cursor_move: (payload: { documentId: string; range: { start: number; end: number } | null }) => void;
  typing_chat: (payload: { workspaceId: string; isTyping: boolean }) => void;
  typing_editor: (payload: { documentId: string; isTyping: boolean }) => void;
}

export interface ServerToClientEvents {
  workspace_users: (users: ActiveUserPresence[]) => void;
  document_users: (users: ActiveUserPresence[]) => void;
  crdt_edit: (payload: { operations: CRDTOperation[] }) => void;
  cursor_update: (payload: { userId: string; range: { start: number; end: number } | null }) => void;
  typing_chat_update: (payload: { userId: string; name: string; isTyping: boolean }) => void;
  typing_editor_update: (payload: { userId: string; name: string; isTyping: boolean }) => void;
  new_message: (message: Message) => void;
  message_seen_update: (payload: { messageId: string; seenBy: string[] }) => void;
  new_notification: (notification: Notification) => void;
  new_activity: (activity: Activity) => void;
}

export type CRDTOperation =
  | { type: 'insert'; char: string; position: CRDTPosition }
  | { type: 'delete'; position: CRDTPosition };
