import rateLimit from 'express-rate-limit';

// Shared presets. Keyed by IP by default; for authed routes we key by user id
// when available so one campus behind a NAT doesn't share a single bucket.
const keyByUserOrIp = (req) => req.user?.id || req.ip;

const branded = (message) => (req, res) =>
  res.status(429).json({ error: { message, code: 'RATE_LIMITED' } });

// Generous default for reads.
export const standardLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: keyByUserOrIp,
  handler: branded('whoa slow down. try again in a sec.'),
});

// Tight limit for writes (posting, claiming, reacting).
export const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: keyByUserOrIp,
  handler: branded('easy tiger. give it a moment.'),
});

// Strict limit for unauthenticated, abuse-prone endpoints (email check, donate).
export const strictLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: branded('too many tries. take a breather.'),
});
