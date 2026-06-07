import { supabase } from '../config/supabase.js';
import { ApiError } from '../middleware/errorHandler.js';

const DEATH_CHANNEL = 'death-clock';

function daysBetween(future) {
  const ms = new Date(future).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

// GET /donations/clock — read the death clock state for display.
export async function getClock() {
  const [{ data: config, error: cErr }, { data: donos, error: dErr }] = await Promise.all([
    supabase.from('app_config').select('death_date').eq('id', 1).single(),
    supabase
      .from('donations')
      .select('amount_cents, days_added, donor_name, donor_message, created_at')
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  if (cErr || !config) throw new ApiError(500, "the clock is being weird rn. try again?", 'CLOCK_QUERY');
  if (dErr) throw new ApiError(500, "the clock is being weird rn. try again?", 'CLOCK_QUERY');

  const totalCents = (donos ?? []).reduce((s, d) => s + d.amount_cents, 0);
  const totalDays = (donos ?? []).reduce((s, d) => s + d.days_added, 0);

  return {
    deathDate: config.death_date,
    daysRemaining: daysBetween(config.death_date),
    totalDonations: totalCents / 100,
    totalDays,
    recentDonors: (donos ?? []).map((d) => ({
      name: d.donor_name || 'anon',
      message: d.donor_message,
      amount: d.amount_cents / 100,
      daysAdded: d.days_added,
      at: d.created_at,
    })),
  };
}

// POST /donations — record a donation, extend the clock atomically, broadcast.
// NOTE: currently open. Gate behind a payment webhook signature before real
// money flows (see docs/agents/known-quirks.md).
export async function recordDonation({ amountCents, daysAdded, donorName, donorMessage, externalRef }) {
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new ApiError(400, 'that donation amount looks off.', 'BAD_AMOUNT');
  }
  // Default: $1 = 1 day, if caller didn't specify.
  const days = Number.isInteger(daysAdded) ? daysAdded : Math.floor(amountCents / 100);

  // 1) Ledger row.
  const { error: insErr } = await supabase.from('donations').insert({
    amount_cents: amountCents,
    days_added: days,
    donor_name: donorName ?? null,
    donor_message: donorMessage ?? null,
    external_ref: externalRef ?? null,
  });
  if (insErr) throw new ApiError(400, "couldn't record that donation. try again?", 'DONATION_FAILED');

  // 2) Extend the clock atomically (RPC, not read-modify-write).
  const { data: newDeathDate, error: rpcErr } = await supabase.rpc('extend_death_clock', { days });
  if (rpcErr) throw new ApiError(500, 'donation saved but the clock hiccuped. it will catch up.', 'CLOCK_EXTEND');

  // 3) Broadcast AFTER the DB write so the source of truth is committed first.
  try {
    const channel = supabase.channel(DEATH_CHANNEL);
    await channel.send({
      type: 'broadcast',
      event: 'death_extended',
      payload: {
        type: 'death_extended',
        deathDate: newDeathDate,
        daysAdded: days,
        donorName: donorName || 'anon',
        donorMessage: donorMessage || null,
      },
    });
    await supabase.removeChannel(channel);
  } catch (err) {
    // Broadcast is a notification, not the source of truth. Clients recover on
    // next GET /donations/clock. Don't fail the request.
    console.error('[donations] broadcast failed:', err);
  }

  return { deathDate: newDeathDate, daysAdded: days };
}
