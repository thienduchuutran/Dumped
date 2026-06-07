import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { requireVerified } from '../middleware/requireVerified.js';
import { writeLimiter } from '../middleware/rateLimiter.js';
import { addReaction, removeReaction } from '../services/reactionsService.js';

const router = Router();

const ReactionBody = z.object({
  listingId: z.string().uuid(),
  emoji: z.string().min(1),
});

// POST /reactions — add an emoji reaction (verified users only).
router.post(
  '/',
  requireAuth,
  requireVerified,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = ReactionBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "that reaction didn't make sense. try again?", 'BAD_INPUT');
    const result = await addReaction({ profile: req.profile, ...parsed.data });
    res.status(201).json(result);
  })
);

// DELETE /reactions — remove your reaction.
router.delete(
  '/',
  requireAuth,
  requireVerified,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = ReactionBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "that reaction didn't make sense. try again?", 'BAD_INPUT');
    const result = await removeReaction({ profile: req.profile, ...parsed.data });
    res.json(result);
  })
);

export default router;
