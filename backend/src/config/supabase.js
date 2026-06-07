import { createClient } from '@supabase/supabase-js';

// Service-role client. This bypasses RLS by design — the backend is trusted and
// does its own authorization in middleware/services (see docs/agents/auth.md).
// NEVER ship this key to a client or log it.
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to .env and fill it in.'
  );
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// Verify a user's access token and return the auth user. Used by auth middleware.
// We create a short-lived client scoped to the caller's token so getUser()
// validates the JWT against Supabase Auth.
export async function getUserFromToken(token) {
  const scoped = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await scoped.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}
