import { create } from 'zustand';
import type { UserProfile } from '@deskgame/shared';

const STORAGE_KEY = 'deskgame_auth_v1';

interface StoredAuth {
  token: string;
  user: UserProfile;
}

function loadStoredAuth(): StoredAuth | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth;
    if (typeof parsed?.token === 'string' && typeof parsed?.user?.id === 'string') {
      return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return null;
}

const initial = loadStoredAuth();

interface AuthState {
  token: string | null;
  user: UserProfile | null;
  passportModalOpen: boolean;
  pendingInviteRoomCode: string | null;
  setSession: (token: string, user: UserProfile) => void;
  clearSession: () => void;
  setPassportModalOpen: (open: boolean) => void;
  setPendingInviteRoomCode: (code: string | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: initial?.token ?? null,
  user: initial?.user ?? null,
  passportModalOpen: false,
  pendingInviteRoomCode: null,
  setSession: (token, user) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
    } catch {
      // ignore storage quota
    }
    set({ token, user });
  },
  clearSession: () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    set({ token: null, user: null });
  },
  setPassportModalOpen: (open) => set({ passportModalOpen: open }),
  setPendingInviteRoomCode: (code) => set({ pendingInviteRoomCode: code }),
}));
