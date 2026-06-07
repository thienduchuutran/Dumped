import { ApiError } from './errorHandler.js';

// Blocks users who haven't cleared the 3-listing gate (is_verified = false).
// Apply ONLY to features gated behind verification (claims, reactions). Do NOT
// apply to POST /listings (that's how they get verified) or to reading the feed.
// See docs/agents/auth.md.
export function requireVerified(req, _res, next) {
  if (!req.profile) {
    throw new ApiError(403, 'finish setting up your account first.', 'NO_PROFILE');
  }
  if (!req.profile.is_verified) {
    throw new ApiError(
      403,
      'post 3 free things to unlock this. you got this.',
      'NOT_VERIFIED'
    );
  }
  next();
}
