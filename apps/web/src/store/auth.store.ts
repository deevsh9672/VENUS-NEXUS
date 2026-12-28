import { create } from "zustand";
import type { UserProfile } from "@/lib/types";

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  hydrated: boolean;
  setSession: (user: UserProfile, accessToken?: string | null) => void;
  setUser: (user: UserProfile | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  hydrated: false,
  setSession: (user, accessToken = null) => set({ user, accessToken, hydrated: true }),
  setUser: (user) => set({ user }),
  clearSession: () => set({ user: null, accessToken: null, hydrated: true }),
}));
