import { create } from 'zustand';
import type { User, UserSettings } from '../shared/types';
import { apiFetch, setTokens, clearTokens, getTokens } from '../utils/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (name: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfile: (formData: FormData) => Promise<boolean>;
  updateSettings: (settings: Partial<UserSettings>) => Promise<boolean>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => {
  // Listen for logout events dispatched by the API utility
  if (typeof window !== 'undefined') {
    window.addEventListener('auth_logout', () => {
      get().logout();
    });
  }

  return {
    user: null,
    isAuthenticated: false,
    loading: false,
    error: null,

    clearError: () => set({ error: null }),

    initialize: async () => {
      const { accessToken } = getTokens();
      if (!accessToken) {
        set({ isAuthenticated: false, loading: false });
        return;
      }

      set({ loading: true });
      try {
        const res = await apiFetch('/auth/me');
        if (res.ok) {
          const user = await res.json();
          set({ user, isAuthenticated: true, error: null });
        } else {
          clearTokens();
          set({ user: null, isAuthenticated: false });
        }
      } catch (err) {
        set({ error: 'Connection failed during initialization' });
      } finally {
        set({ loading: false });
      }
    },

    login: async (email, password) => {
      set({ loading: true, error: null });
      try {
        const res = await apiFetch('/auth/login', {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ email, password }),
        });

        const data = await res.json();

        if (!res.ok) {
          set({ error: data.error || 'Login failed', loading: false });
          return false;
        }

        setTokens(data.accessToken, data.refreshToken);
        set({ user: data.user, isAuthenticated: true, error: null, loading: false });
        return true;
      } catch (err) {
        set({ error: 'Server connection failed', loading: false });
        return false;
      }
    },

    signup: async (name, email, password) => {
      set({ loading: true, error: null });
      try {
        const res = await apiFetch('/auth/signup', {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ name, email, password }),
        });

        const data = await res.json();

        if (!res.ok) {
          set({ error: data.error || 'Signup failed', loading: false });
          return false;
        }

        setTokens(data.accessToken, data.refreshToken);
        set({ user: data.user, isAuthenticated: true, error: null, loading: false });
        return true;
      } catch (err) {
        set({ error: 'Server connection failed', loading: false });
        return false;
      }
    },

    logout: async () => {
      const { refreshToken } = getTokens();
      if (refreshToken) {
        try {
          await apiFetch('/auth/logout', {
            method: 'POST',
            body: JSON.stringify({ refreshToken }),
          });
        } catch (err) {
          console.error('Logout error', err);
        }
      }
      clearTokens();
      set({ user: null, isAuthenticated: false, error: null });
    },

    updateProfile: async (formData: FormData) => {
      set({ loading: true, error: null });
      try {
        const res = await apiFetch('/users/profile', {
          method: 'PUT',
          headers: {}, // fetch automatically binds correct multipart headers for FormData
          body: formData,
        });

        const data = await res.json();

        if (!res.ok) {
          set({ error: data.error || 'Profile update failed', loading: false });
          return false;
        }

        set({ user: data, error: null, loading: false });
        return true;
      } catch (err) {
        set({ error: 'Server connection failed', loading: false });
        return false;
      }
    },

    updateSettings: async (settings) => {
      try {
        const res = await apiFetch('/settings', {
          method: 'PUT',
          body: JSON.stringify(settings),
        });

        const data = await res.json();

        if (!res.ok) {
          set({ error: 'Settings update failed' });
          return false;
        }

        const user = get().user;
        if (user) {
          set({
            user: {
              ...user,
              settings: {
                ...user.settings,
                ...data,
              },
            },
          });
        }
        return true;
      } catch (err) {
        return false;
      }
    },
  };
});
