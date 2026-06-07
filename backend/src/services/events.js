import { supabase } from '../config/supabase.js';

// Append-only event logging for the ML feature store. Best-effort: a failed
// event insert must never fail the request that triggered it. See
// docs/agents/database.md (events table is insert-only, no SELECT RLS).
export async function logEvent({ eventType, userId = null, listingId = null, campusId = null, metadata = {} }) {
  try {
    const { error } = await supabase.from('events').insert({
      event_type: eventType,
      user_id: userId,
      listing_id: listingId,
      campus_id: campusId,
      metadata,
    });
    if (error) console.error('[events] insert failed:', error.message);
  } catch (err) {
    console.error('[events] insert threw:', err);
  }
}
