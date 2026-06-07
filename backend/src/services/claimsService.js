import { supabase } from '../config/supabase.js';
import { ApiError } from '../middleware/errorHandler.js';
import { logEvent } from './events.js';
import { sendPush } from './pushNotifier.js';

// Status transitions allowed, keyed by who can make them.
const OWNER_TRANSITIONS = { accepted: ['requested'], completed: ['accepted'], ghosted: ['accepted'] };
const CLAIMER_TRANSITIONS = { cancelled: ['requested', 'accepted'] };

export async function createClaim({ profile, listingId, message }) {
  // Listing must exist and be active.
  const { data: listing, error: lErr } = await supabase
    .from('listings')
    .select('id, user_id, campus_id, status, title')
    .eq('id', listingId)
    .single();
  if (lErr || !listing) throw new ApiError(404, "can't find that listing. it might be gone lol.", 'NOT_FOUND');
  if (listing.status !== 'active') throw new ApiError(409, 'too late — that one is already spoken for.', 'NOT_ACTIVE');
  if (listing.user_id === profile.id) throw new ApiError(400, "you can't claim your own stuff lol.", 'OWN_LISTING');

  const { data, error } = await supabase
    .from('claims')
    .insert({ listing_id: listingId, claimer_id: profile.id, message: message ?? null })
    .select('*')
    .single();
  if (error) throw new ApiError(400, "couldn't send that claim. try again?", 'CLAIM_FAILED');

  logEvent({ eventType: 'claim_request', userId: profile.id, listingId, campusId: profile.campus_id });

  // Notify the owner (best-effort).
  const { data: owner } = await supabase
    .from('users')
    .select('expo_push_token')
    .eq('id', listing.user_id)
    .maybeSingle();
  if (owner?.expo_push_token) {
    sendPush(owner.expo_push_token, {
      title: 'someone wants your stuff 👀',
      body: `"${listing.title}" got a new claim.`,
      data: { type: 'claim', listingId },
    });
  }

  return data;
}

export async function updateClaim({ profile, claimId, nextStatus }) {
  const { data: claim, error } = await supabase
    .from('claims')
    .select('*, listing:listings ( id, user_id, status )')
    .eq('id', claimId)
    .single();
  if (error || !claim) throw new ApiError(404, "can't find that claim.", 'NOT_FOUND');

  const isOwner = claim.listing?.user_id === profile.id;
  const isClaimer = claim.claimer_id === profile.id;
  if (!isOwner && !isClaimer) throw new ApiError(403, "that's not yours to touch.", 'FORBIDDEN');

  const table = isOwner ? OWNER_TRANSITIONS : CLAIMER_TRANSITIONS;
  const allowedFrom = table[nextStatus];
  if (!allowedFrom || !allowedFrom.includes(claim.status)) {
    throw new ApiError(409, "can't change the claim to that right now.", 'BAD_TRANSITION');
  }

  const { data: updated, error: updErr } = await supabase
    .from('claims')
    .update({ status: nextStatus })
    .eq('id', claimId)
    .select('*')
    .single();
  if (updErr) throw new ApiError(400, "couldn't update the claim. try again?", 'UPDATE_FAILED');

  // Completing a claim closes the listing and bumps the giver's give_score.
  if (nextStatus === 'completed') {
    await supabase.from('listings').update({ status: 'claimed' }).eq('id', claim.listing.id);
    await bumpGiveScore(claim.listing.user_id);
  }

  return updated;
}

async function bumpGiveScore(userId) {
  const { data } = await supabase.from('users').select('give_score').eq('id', userId).maybeSingle();
  if (data) {
    await supabase.from('users').update({ give_score: (data.give_score ?? 0) + 1 }).eq('id', userId);
  }
}

export async function listClaimsForOwner(profile, listingId) {
  // Owner-only view of claims on their listing.
  const { data: listing } = await supabase
    .from('listings')
    .select('id, user_id')
    .eq('id', listingId)
    .maybeSingle();
  if (!listing || listing.user_id !== profile.id) {
    throw new ApiError(403, "those aren't your claims to see.", 'FORBIDDEN');
  }
  const { data, error } = await supabase
    .from('claims')
    .select('*, claimer:users!claims_claimer_id_fkey ( username, give_score )')
    .eq('listing_id', listingId)
    .order('created_at', { ascending: false });
  if (error) throw new ApiError(500, "couldn't load claims. try again?", 'CLAIMS_QUERY');
  return data ?? [];
}
