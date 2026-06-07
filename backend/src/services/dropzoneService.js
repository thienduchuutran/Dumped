import { supabase } from '../config/supabase.js';
import { ApiError } from '../middleware/errorHandler.js';
import { createListing } from './listingsService.js';

// GET /dropzone/status — is a Drop Zone window active, how long left, and which
// listings were posted during the current window.
export async function getDropZoneStatus(campusId) {
  const { data: config, error } = await supabase
    .from('app_config')
    .select('drop_zone_active, drop_zone_ends_at, updated_at')
    .eq('id', 1)
    .single();
  if (error || !config) throw new ApiError(500, 'drop zone status is being weird. try again?', 'DZ_QUERY');

  const now = Date.now();
  const endsAt = config.drop_zone_ends_at ? new Date(config.drop_zone_ends_at).getTime() : 0;
  const active = config.drop_zone_active && endsAt > now;
  const secondsRemaining = active ? Math.floor((endsAt - now) / 1000) : 0;

  let windowListings = [];
  if (active && campusId) {
    // Listings flagged is_drop_zone posted since the window opened.
    const { data } = await supabase
      .from('listings')
      .select('id, title, created_at')
      .eq('campus_id', campusId)
      .eq('is_drop_zone', true)
      .eq('status', 'active')
      .gte('created_at', config.updated_at)
      .order('created_at', { ascending: false })
      .limit(50);
    windowListings = data ?? [];
  }

  return {
    active,
    endsAt: active ? config.drop_zone_ends_at : null,
    secondsRemaining,
    listings: windowListings,
  };
}

// POST /dropzone/post — create a listing flagged is_drop_zone. Only allowed
// while a window is active.
export async function postToDropZone({ profile, input }) {
  const status = await getDropZoneStatus(profile.campus_id);
  if (!status.active) {
    throw new ApiError(409, 'no drop zone active rn. come back when it opens ⚡', 'DZ_CLOSED');
  }
  return createListing({ profile, input: { ...input, isDropZone: true } });
}
