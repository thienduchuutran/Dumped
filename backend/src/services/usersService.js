import { supabase } from '../config/supabase.js';
import { ApiError } from '../middleware/errorHandler.js';
import { publicUrlFor } from '../config/r2.js';

function shapeProfile(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    avatarUrl: row.avatar_r2_key ? publicUrlFor(row.avatar_r2_key) : null,
    giveScore: row.give_score,
    karma: row.karma,
    strikeCount: row.strike_count,
    isVerified: row.is_verified,
    createdAt: row.created_at,
  };
}

export async function getPublicProfile(id) {
  const { data, error } = await supabase.from('users').select('*').eq('id', id).maybeSingle();
  if (error) throw new ApiError(500, "couldn't load that profile. try again?", 'PROFILE_QUERY');
  if (!data) throw new ApiError(404, "no one's home at that profile.", 'NOT_FOUND');
  return shapeProfile(data);
}

export async function updateMe({ userId, patch }) {
  const allowed = {};
  if (patch.displayName !== undefined) allowed.display_name = patch.displayName;
  if (patch.bio !== undefined) allowed.bio = patch.bio;
  if (patch.avatarR2Key !== undefined) allowed.avatar_r2_key = patch.avatarR2Key;
  if (patch.expoPushToken !== undefined) allowed.expo_push_token = patch.expoPushToken;

  if (Object.keys(allowed).length === 0) {
    throw new ApiError(400, 'nothing to update lol.', 'NOTHING_TO_UPDATE');
  }

  const { data, error } = await supabase
    .from('users')
    .update(allowed)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw new ApiError(400, "couldn't save that. try again?", 'UPDATE_FAILED');
  return shapeProfile(data);
}
