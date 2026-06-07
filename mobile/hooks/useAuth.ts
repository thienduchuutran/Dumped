import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';

// Shape of the authed user's app profile, plus the listing count that drives the
// 3-listing verification gate. The provider (see app/_layout.tsx) owns the
// state; this file is the context + hook + types.
export type Profile = {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  giveScore: number;
  karma: number;
  isVerified: boolean;
};

export type AuthState = {
  session: Session | null;
  profile: Profile | null;
  listingCount: number;
  loading: boolean;
  /** How many more listings until the account unlocks (0 if verified). */
  remainingToUnlock: number;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthState | undefined>(undefined);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider> (app/_layout.tsx)');
  return ctx;
}
