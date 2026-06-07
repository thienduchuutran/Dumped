import cron from 'node-cron';
import { supabase } from '../config/supabase.js';

// Cron job: flip active listings past their expires_at to 'expired'.
// Started from index.js. See docs/agents/backend.md.

async function expireOldListings() {
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('listings')
    .update({ status: 'expired' })
    .eq('status', 'active')
    .lt('expires_at', nowIso)
    .select('id');

  if (error) {
    console.error('[expiryWorker] failed:', error.message);
    return;
  }
  if (data?.length) console.log(`[expiryWorker] expired ${data.length} listing(s)`);
}

export function startExpiryWorker() {
  // Every hour, on the hour.
  cron.schedule('0 * * * *', () => {
    expireOldListings().catch((e) => console.error('[expiryWorker] threw:', e));
  });
  // Run once shortly after boot so a freshly-deployed instance catches up.
  setTimeout(() => expireOldListings().catch(() => {}), 5000);
  console.log('[expiryWorker] scheduled (hourly)');
}
