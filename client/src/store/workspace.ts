import { create } from 'zustand';
import type { Workspace, Document, Message, Activity, Notification } from '../shared/types';
import { apiFetch } from '../utils/api';

interface WorkspaceState {
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  documents: Document[];
  currentDocument: Document | null;
  activities: Activity[];
  messages: Message[];
  notifications: Notification[];
  loading: boolean;
  chatLoading: boolean;
  hasMoreMessages: boolean;
  
  fetchWorkspaces: () => Promise<void>;
  fetchWorkspace: (id: string) => Promise<boolean>;
  createWorkspace: (name: string, description?: string, icon?: string) => Promise<Workspace | null>;
  joinWorkspace: (inviteCode: string) => Promise<boolean>;
  deleteWorkspace: (id: string) => Promise<boolean>;
  
  fetchDocuments: (workspaceId: string) => Promise<void>;
  createDocument: (title: string, workspaceId: string) => Promise<Document | null>;
  fetchDocument: (id: string) => Promise<Document | null>;
  deleteDocument: (id: string) => Promise<boolean>;
  pinDocument: (id: string) => Promise<boolean>;
  
  fetchActivities: (workspaceId: string) => Promise<void>;
  addActivity: (activity: Activity) => void;
  
  fetchMessages: (workspaceId: string, before?: string) => Promise<void>;
  addMessage: (message: Message) => void;
  updateMessageSeen: (messageId: string, seenBy: string[]) => void;
  
  fetchNotifications: () => Promise<void>;
  addNotification: (notification: Notification) => void;
  markNotificationsRead: () => Promise<void>;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  currentWorkspace: null,
  documents: [],
  currentDocument: null,
  activities: [],
  messages: [],
  notifications: [],
  loading: false,
  chatLoading: false,
  hasMoreMessages: true,

  fetchWorkspaces: async () => {
    set({ loading: true });
    try {
      const res = await apiFetch('/workspaces');
      if (res.ok) {
        const data = await res.json();
        set({ workspaces: data });
      }
    } catch (err) {
      console.error('Fetch workspaces error', err);
    } finally {
      set({ loading: false });
    }
  },

  fetchWorkspace: async (id) => {
    set({ loading: true });
    try {
      const res = await apiFetch(`/workspaces/${id}`);
      if (res.ok) {
        const workspace = await res.json();
        set({ currentWorkspace: workspace });
        return true;
      }
      return false;
    } catch (err) {
      return false;
    } finally {
      set({ loading: false });
    }
  },

  createWorkspace: async (name, description, icon) => {
    try {
      const res = await apiFetch('/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name, description, icon }),
      });
      if (res.ok) {
        const workspace = await res.json();
        set((state) => ({ workspaces: [workspace, ...state.workspaces] }));
        return workspace;
      }
      return null;
    } catch (err) {
      return null;
    }
  },

  joinWorkspace: async (inviteCode) => {
    try {
      const res = await apiFetch('/workspaces/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      });
      if (res.ok) {
        const workspace = await res.json();
        set((state) => ({ workspaces: [workspace, ...state.workspaces] }));
        return true;
      }
      return false;
    } catch (err) {
      return false;
    }
  },

  deleteWorkspace: async (id) => {
    try {
      const res = await apiFetch(`/workspaces/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        set((state) => ({
          workspaces: state.workspaces.filter((w) => w.id !== id),
          currentWorkspace: state.currentWorkspace?.id === id ? null : state.currentWorkspace,
        }));
        return true;
      }
      return false;
    } catch (err) {
      return false;
    }
  },

  fetchDocuments: async (workspaceId) => {
    try {
      const res = await apiFetch(`/documents/workspace/${workspaceId}`);
      if (res.ok) {
        const docs = await res.json();
        set({ documents: docs });
      }
    } catch (err) {
      console.error('Fetch documents error', err);
    }
  },

  createDocument: async (title, workspaceId) => {
    try {
      const res = await apiFetch('/documents', {
        method: 'POST',
        body: JSON.stringify({ title, workspaceId }),
      });
      if (res.ok) {
        const doc = await res.json();
        set((state) => ({ documents: [doc, ...state.documents] }));
        return doc;
      }
      return null;
    } catch (err) {
      return null;
    }
  },

  fetchDocument: async (id) => {
    try {
      const res = await apiFetch(`/documents/${id}`);
      if (res.ok) {
        const doc = await res.json();
        set({ currentDocument: doc });
        return doc;
      }
      return null;
    } catch (err) {
      return null;
    }
  },

  deleteDocument: async (id) => {
    try {
      const res = await apiFetch(`/documents/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        set((state) => ({
          documents: state.documents.filter((d) => d.id !== id),
          currentDocument: state.currentDocument?.id === id ? null : state.currentDocument,
        }));
        return true;
      }
      return false;
    } catch (err) {
      return false;
    }
  },

  pinDocument: async (id) => {
    try {
      const res = await apiFetch(`/documents/${id}/pin`, {
        method: 'PUT',
      });
      if (res.ok) {
        const data = await res.json();
        // Update local workspaces pinned array
        const current = get().currentWorkspace;
        if (current) {
          set({
            currentWorkspace: {
              ...current,
              pinnedDocs: data.pinnedDocs,
            },
          });
        }
        return true;
      }
      return false;
    } catch (err) {
      return false;
    }
  },

  fetchActivities: async (workspaceId) => {
    try {
      const res = await apiFetch(`/activity/workspace/${workspaceId}`);
      if (res.ok) {
        const data = await res.json();
        set({ activities: data });
      }
    } catch (err) {
      console.error(err);
    }
  },

  addActivity: (activity) => {
    set((state) => ({ activities: [activity, ...state.activities].slice(0, 100) }));
  },

  fetchMessages: async (workspaceId, before) => {
    if (get().chatLoading) return;
    set({ chatLoading: true });
    try {
      const url = before
        ? `/chat/workspace/${workspaceId}?before=${encodeURIComponent(before)}`
        : `/chat/workspace/${workspaceId}`;
      const res = await apiFetch(url);
      if (res.ok) {
        const newMessages = await res.json();
        set((state) => {
          const merged = before ? [...newMessages, ...state.messages] : newMessages;
          return {
            messages: merged,
            hasMoreMessages: newMessages.length === 30, // matches API limit
          };
        });
      }
    } catch (err) {
      console.error('Fetch chat error', err);
    } finally {
      set({ chatLoading: false });
    }
  },

  addMessage: (message) => {
    // Only append if it belongs to the current workspace
    if (get().currentWorkspace?.id !== message.workspace) return;
    
    set((state) => {
      // Prevent duplicates
      if (state.messages.some((m) => m.id === message.id)) return state;
      return { messages: [...state.messages, message] };
    });
  },

  updateMessageSeen: (messageId, seenBy) => {
    set((state) => ({
      messages: state.messages.map((m) =>
        m.id === messageId ? { ...m, seenBy } : m
      ),
    }));
  },

  fetchNotifications: async () => {
    // Basic mock / placeholder client api endpoint structure: notifications can be loaded from DB / locally
    // For completeness, if we didn't add a dedicated /notifications API, we can fetch workspace activities as notification items
    // or call `/settings` or write a local notification store. Let's make it a local notification queue.
  },

  addNotification: (notification) => {
    set((state) => ({
      notifications: [notification, ...state.notifications],
    }));
  },

  markNotificationsRead: async () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
  },
}));
