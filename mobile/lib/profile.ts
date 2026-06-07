import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { storage } from './storage';
import type { Profile } from '../hooks/useAuth';

// Keys we stash during signup so the profile row can be created on first
// authenticated load (handles the email-confirmation delay where no session
// exists at signup time). See docs/agents/auth.md.
export const PENDING_CAMPUS_KEY = 'pending_campus_id';
export const PENDING_USERNAME_KEY = 'pending_username';

function shape(row: any): Profile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    avatarUrl: null, // resolved by backend on public profile fetch
    giveScore: row.give_score ?? 0,
    karma: row.karma ?? 0,
    isVerified: !!row.is_verified,
  };
}

// Suggest a username from an email local part + a short random suffix.
export function suggestUsername(email: string): string {
  const base = (email.split('@')[0] || 'student').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
  return `${base || 'student'}${Math.floor(1000 + Math.random() * 9000)}`;
}

// Ensure the app `users` row exists for this session; create it if missing using
// the campus_id + username stashed at signup. RLS users_insert_self allows the
// client to insert its own row (auth.uid() = id).
export async function ensureProfile(session: Session): Promise<Profile | null> {
  const uid = session.user.id;

  const { data: existing } = await supabase.from('users').select('*').eq('id', uid).maybeSingle();
  if (existing) return shape(existing);

  const campusId = await storage.get<string>(PENDING_CAMPUS_KEY);
  const username =
    (await storage.get<string>(PENDING_USERNAME_KEY)) ?? suggestUsername(session.user.email ?? '');
  if (!campusId) return null; // can't create without a campus; signup must set this

  const { data, error } = await supabase
    .from('users')
    .insert({ id: uid, campus_id: campusId, username })
    .select('*')
    .single();
  if (error) {
    console.warn('[profile] create failed:', error.message);
    return null;
  }

  await storage.remove(PENDING_CAMPUS_KEY);
  await storage.remove(PENDING_USERNAME_KEY);
  return shape(data);
}

// Count the user's qualifying listings (drives the 3-listing gate).
export async function countMyListings(uid: string): Promise<number> {
  const { count } = await supabase
    .from('listings')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', uid)
    .in('status', ['active', 'claimed', 'expired']);
  return count ?? 0;
}
