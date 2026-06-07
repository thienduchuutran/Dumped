import { supabase } from '../config/supabase.js';
import { ApiError } from '../middleware/errorHandler.js';
import { publicUrlFor } from '../config/r2.js';
import { scoreListings, localChaosScore } from './feedRanker.js';
import { logEvent } from './events.js';
import { sendPush } from './pushNotifier.js';

const PAGE_SIZE = 20;
const VERIFY_THRESHOLD = 3;

// A listing "qualifies" toward verification once it's not pending moderation.
const QUALIFYING_STATUSES = ['active', 'claimed', 'expired'];

// --- helpers ----------------------------------------------------------------

// Cursor is an opaque base64 offset. Simple + predictable for the scaffold;
// swap for keyset pagination before this feed gets large. (known-quirks: TODO)
function encodeCursor(offset) {
  return Buffer.from(String(offset)).toString('base64url');
}
function decodeCursor(cursor) {
  if (!cursor) return 0;
  const n = parseInt(Buffer.from(cursor, 'base64url').toString('utf8'), 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

// Shape one DB row (with nested relations) into the API listing object.
function shapeListing(row) {
  const reactionCounts = {};
  for (const r of row.reactions ?? []) {
    reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
  }
  const openClaims = (row.claims ?? []).filter((c) =>
    ['requested', 'accepted'].includes(c.status)
  ).length;

  const images = [...(row.listing_images ?? [])].sort(
    (a, b) => a.display_order - b.display_order
  );
  const topImage = images[0] ? publicUrlFor(images[0].r2_key) : null;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    condition: row.condition,
    status: row.status,
    isDropZone: row.is_drop_zone,
    viewCount: row.view_count,
    shareCount: row.share_count,
    chaosScore: row.chaos_score,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    imageUrl: topImage,
    reactionCounts,
    claimCount: openClaims,
    poster: row.user
      ? { id: row.user_id, username: row.user.username, giveScore: row.user.give_score }
      : null,
  };
}

const LISTING_SELECT = `
  *,
  user:users!listings_user_id_fkey ( username, give_score ),
  listing_images ( r2_key, display_order ),
  reactions ( emoji ),
  claims ( status )
`;

// --- feed -------------------------------------------------------------------

export async function getFeed({ campusId, cursor, category, dropZoneOnly }) {
  if (!campusId) throw new ApiError(400, "we couldn't figure out your campus. log back in?", 'NO_CAMPUS');

  const offset = decodeCursor(cursor);

  let query = supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('campus_id', campusId)
    .eq('status', 'active')
    .order('chaos_score', { ascending: false })
    .order('created_at', { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (category) query = query.eq('category', category);
  if (dropZoneOnly) query = query.eq('is_drop_zone', true);

  const { data, error } = await query;
  if (error) throw new ApiError(500, "couldn't load the feed rn. try again?", 'FEED_QUERY');

  const items = (data ?? []).map(shapeListing);
  const nextCursor = items.length === PAGE_SIZE ? encodeCursor(offset + PAGE_SIZE) : null;

  // Fire-and-forget: refresh chaos scores for this batch via ML (or local
  // fallback). Never blocks or fails the feed response.
  refreshChaosScores(data ?? []).catch(() => {});

  return { items, nextCursor };
}

// Recompute + persist chaos_score for a batch. Async, best-effort.
async function refreshChaosScores(rows) {
  if (rows.length === 0) return;
  const now = Date.now();
  const enriched = rows.map((r) => ({
    id: r.id,
    reaction_count: (r.reactions ?? []).length,
    share_count: r.share_count ?? 0,
    claim_count: (r.claims ?? []).length,
    view_count: r.view_count ?? 0,
    age_hours: (now - new Date(r.created_at).getTime()) / 3.6e6,
    is_drop_zone: r.is_drop_zone,
  }));

  const mlScores = await scoreListings(enriched);
  await Promise.all(
    enriched.map((e) => {
      const score = mlScores?.get(e.id) ?? localChaosScore(e);
      return supabase.from('listings').update({ chaos_score: score }).eq('id', e.id);
    })
  );
}

// --- detail -----------------------------------------------------------------

export async function getListingById(id, viewerId) {
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('id', id)
    .single();

  if (error || !data) throw new ApiError(404, "can't find that listing. it might be gone lol.", 'NOT_FOUND');

  // Count the view (best-effort) — both the event log and the denormalized count.
  logEvent({ eventType: 'listing_view', userId: viewerId, listingId: id, campusId: data.campus_id });
  supabase
    .from('listings')
    .update({ view_count: (data.view_count ?? 0) + 1 })
    .eq('id', id)
    .then(() => {}, () => {});

  return shapeListing(data);
}

// --- create -----------------------------------------------------------------

export async function createListing({ profile, input }) {
  if (!profile) throw new ApiError(403, 'finish setting up your account first.', 'NO_PROFILE');

  const { data: listing, error } = await supabase
    .from('listings')
    .insert({
      user_id: profile.id,
      campus_id: profile.campus_id,
      title: input.title,
      description: input.description ?? null,
      category: input.category,
      condition: input.condition ?? null,
      is_drop_zone: !!input.isDropZone,
    })
    .select('*')
    .single();

  if (error) throw new ApiError(400, "couldn't post that. check the fields and try again?", 'CREATE_FAILED');

  // Attach images (keys produced by the presign flow), if any.
  if (Array.isArray(input.imageKeys) && input.imageKeys.length) {
    const rows = input.imageKeys.map((r2_key, i) => ({
      listing_id: listing.id,
      r2_key,
      display_order: i,
    }));
    const { error: imgErr } = await supabase.from('listing_images').insert(rows);
    if (imgErr) console.error('[listings] image insert failed:', imgErr.message);
  }

  logEvent({
    eventType: input.isDropZone ? 'drop_zone_post' : 'listing_posted',
    userId: profile.id,
    listingId: listing.id,
    campusId: profile.campus_id,
  });

  await maybeVerifyUser(profile);

  return shapeListing({ ...listing, user: { username: profile.username, give_score: profile.give_score } });
}

// Flip is_verified once the user has >= 3 qualifying listings, and push the
// unlock notification. Source of truth is the count, not a separate counter,
// to avoid drift (see docs/agents/auth.md).
async function maybeVerifyUser(profile) {
  if (profile.is_verified) return;

  const { count, error } = await supabase
    .from('listings')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', profile.id)
    .in('status', QUALIFYING_STATUSES);

  if (error) {
    console.error('[listings] verify count failed:', error.message);
    return;
  }
  if ((count ?? 0) < VERIFY_THRESHOLD) return;

  const { error: updErr } = await supabase
    .from('users')
    .update({ is_verified: true })
    .eq('id', profile.id)
    .eq('is_verified', false); // guard against double-fire
  if (updErr) {
    console.error('[listings] verify update failed:', updErr.message);
    return;
  }

  // Push the unlock. Best-effort. (Expo push token storage TODO: a push_tokens
  // table; for now we read it off the profile if present.)
  if (profile.expo_push_token) {
    sendPush(profile.expo_push_token, {
      title: 'Dumped',
      body: "You're in. Your account is now fully unlocked 🎉",
      data: { type: 'verified' },
    });
  }
}

// --- update / delete --------------------------------------------------------

export async function updateListing({ id, ownerId, patch }) {
  const allowed = {};
  for (const k of ['title', 'description', 'category', 'condition', 'status']) {
    if (patch[k] !== undefined) allowed[k] = patch[k];
  }

  const { data, error } = await supabase
    .from('listings')
    .update(allowed)
    .eq('id', id)
    .eq('user_id', ownerId) // explicit ownership check (service role bypasses RLS)
    .select(LISTING_SELECT)
    .single();

  if (error || !data) throw new ApiError(404, "can't update that — it's not yours or it's gone.", 'NOT_FOUND');
  return shapeListing(data);
}

export async function deleteListing({ id, ownerId }) {
  // Soft-delete: status -> 'removed'.
  const { data, error } = await supabase
    .from('listings')
    .update({ status: 'removed' })
    .eq('id', id)
    .eq('user_id', ownerId)
    .select('id')
    .single();

  if (error || !data) throw new ApiError(404, "can't remove that — it's not yours or it's gone.", 'NOT_FOUND');
  return { id: data.id, removed: true };
}
