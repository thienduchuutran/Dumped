// Talks to the ML service to refresh chaos_score. CRITICAL: ML is an
// enhancement, never a hard dependency. If /score is slow or down we fall back
// to recency and the feed still renders. See docs/agents/ml-service.md and the
// "Feed 500s when ML is down" entry in known-quirks.md.

const ML_SERVICE_URL = process.env.ML_SERVICE_URL;
const ML_TIMEOUT_MS = 1500;

/**
 * Ask the ML service to score a batch of listings.
 * @param {Array} listings - rows with engagement counts + age
 * @returns {Promise<Map<string, number>|null>} id -> chaos_score, or null on failure
 */
export async function scoreListings(listings) {
  if (!ML_SERVICE_URL || listings.length === 0) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ML_TIMEOUT_MS);

  try {
    const payload = {
      listings: listings.map((l) => ({
        id: l.id,
        reaction_count: l.reaction_count ?? 0,
        share_count: l.share_count ?? 0,
        claim_count: l.claim_count ?? 0,
        view_count: l.view_count ?? 0,
        age_hours: l.age_hours ?? 0,
        is_drop_zone: !!l.is_drop_zone,
      })),
    };

    const res = await fetch(`${ML_SERVICE_URL.replace(/\/$/, '')}/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`ML /score returned ${res.status}`);

    const json = await res.json();
    const map = new Map();
    for (const s of json.scores ?? []) map.set(s.id, s.chaos_score);
    return map;
  } catch (err) {
    // Expected sometimes (ML down/cold). Log at info level; caller falls back.
    console.warn('[feedRanker] ML scoring unavailable, falling back to recency:', err.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Local fallback so ranking is sane even with no ML service at all. Mirrors the
// heuristic documented for /score so behavior is consistent.
export function localChaosScore(l) {
  const base =
    (l.reaction_count ?? 0) * 0.4 + (l.share_count ?? 0) * 0.3 + (l.claim_count ?? 0) * 0.3;
  const dropBump = l.is_drop_zone ? 1.5 : 0;
  const ageDecay = Math.max(0, 1 - (l.age_hours ?? 0) / 168); // ~1 week half-life-ish
  return (base + dropBump) * (0.5 + 0.5 * ageDecay);
}
