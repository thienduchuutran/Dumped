import { supabase } from '../config/supabase.js';
import { ApiError } from '../middleware/errorHandler.js';
import { logEvent } from './events.js';

const VALID_EMOJI = ['💀', '🤯', '👀', '🔥', '😭'];

export async function addReaction({ profile, listingId, emoji }) {
  if (!VALID_EMOJI.includes(emoji)) {
    throw new ApiError(400, "that's not a vibe we support. pick a real emoji.", 'BAD_EMOJI');
  }

  // Upsert-style: the unique (listing_id, user_id, emoji) constraint makes a
  // duplicate a no-op rather than an error.
  const { data, error } = await supabase
    .from('reactions')
    .upsert(
      { listing_id: listingId, user_id: profile.id, emoji },
      { onConflict: 'listing_id,user_id,emoji', ignoreDuplicates: true }
    )
    .select('id')
    .maybeSingle();

  if (error) throw new ApiError(400, "couldn't add that reaction. try again?", 'REACTION_FAILED');

  logEvent({
    eventType: 'reaction',
    userId: profile.id,
    listingId,
    campusId: profile.campus_id,
    metadata: { emoji },
  });

  return { ok: true, id: data?.id ?? null };
}

export async function removeReaction({ profile, listingId, emoji }) {
  const { error } = await supabase
    .from('reactions')
    .delete()
    .eq('listing_id', listingId)
    .eq('user_id', profile.id)
    .eq('emoji', emoji);

  if (error) throw new ApiError(400, "couldn't remove that reaction. try again?", 'REACTION_FAILED');
  return { ok: true };
}
