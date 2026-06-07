import { supabase, getUserFromToken } from '../config/supabase.js';
import { ApiError, asyncHandler } from './errorHandler.js';

// Verifies the Supabase JWT in `Authorization: Bearer <token>`, then loads the
// app `users` profile. Attaches req.user (auth user) and req.profile (users row).
// See docs/agents/auth.md.
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    throw new ApiError(401, 'you gotta be logged in for that.', 'NO_TOKEN');
  }

  const authUser = await getUserFromToken(token);
  if (!authUser) {
    throw new ApiError(401, 'your session expired. log back in?', 'BAD_TOKEN');
  }

  const { data: profile, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .single();

  // No profile row yet is allowed (e.g. mid-onboarding); routes that need one
  // check req.profile. But a suspended user is blocked everywhere.
  if (error && error.code !== 'PGRST116') {
    throw new ApiError(500, "that didn't work lol. try again?", 'PROFILE_LOOKUP');
  }
  if (profile?.is_suspended) {
    throw new ApiError(
      403,
      'you got suspended bestie. email us if you think this is wrong.',
      'SUSPENDED'
    );
  }

  req.user = authUser;
  req.profile = profile || null;
  req.accessToken = token;
  next();
});
