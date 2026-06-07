import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { standardLimiter, writeLimiter } from '../middleware/rateLimiter.js';
import { getPublicProfile, updateMe } from '../services/usersService.js';

const router = Router();

const UpdateMeBody = z.object({
  displayName: z.string().max(60).optional(),
  bio: z.string().max(300).optional(),
  avatarR2Key: z.string().optional(),
  expoPushToken: z.string().optional(),
});

// PATCH /users/me — update own profile. Defined before /:id so "me" isn't
// captured as an id.
router.patch(
  '/me',
  requireAuth,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = UpdateMeBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "couldn't save that. check the fields?", 'BAD_INPUT');
    const profile = await updateMe({ userId: req.user.id, patch: parsed.data });
    res.json(profile);
  })
);

// GET /users/:id — public profile.
router.get(
  '/:id',
  requireAuth,
  standardLimiter,
  asyncHandler(async (req, res) => {
    const profile = await getPublicProfile(req.params.id);
    res.json(profile);
  })
);

export default router;
