import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { standardLimiter, writeLimiter } from '../middleware/rateLimiter.js';
import { getDropZoneStatus, postToDropZone } from '../services/dropzoneService.js';

const router = Router();

const CATEGORIES = ['furniture', 'electronics', 'textbooks', 'clothing', 'dorm', 'other'];
const CONDITIONS = ['new', 'like_new', 'good', 'fair', 'rough'];

const PostBody = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(2000).optional(),
  category: z.enum(CATEGORIES),
  condition: z.enum(CONDITIONS).optional(),
  imageKeys: z.array(z.string()).max(8).optional(),
});

// GET /dropzone/status — active?, time remaining, current-window listings.
router.get(
  '/status',
  requireAuth,
  standardLimiter,
  asyncHandler(async (req, res) => {
    const status = await getDropZoneStatus(req.profile?.campus_id);
    res.json(status);
  })
);

// POST /dropzone/post — post a listing flagged is_drop_zone (window must be open).
router.post(
  '/post',
  requireAuth,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = PostBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'check the fields and try again?', 'BAD_INPUT');
    const listing = await postToDropZone({ profile: req.profile, input: parsed.data });
    res.status(201).json(listing);
  })
);

export default router;
