import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { standardLimiter } from '../middleware/rateLimiter.js';
import { getFeed } from '../services/listingsService.js';

const router = Router();

// GET /feed?cursor=&category=&drop_zone_only=true
// Ranked feed for the user's campus. Reading the feed does NOT require
// verification — that would defeat onboarding.
router.get(
  '/',
  requireAuth,
  standardLimiter,
  asyncHandler(async (req, res) => {
    const result = await getFeed({
      campusId: req.profile?.campus_id,
      cursor: req.query.cursor,
      category: req.query.category,
      dropZoneOnly: req.query.drop_zone_only === 'true',
    });
    res.json(result);
  })
);

export default router;
