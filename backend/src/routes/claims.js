import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { requireVerified } from '../middleware/requireVerified.js';
import { writeLimiter, standardLimiter } from '../middleware/rateLimiter.js';
import { createClaim, updateClaim, listClaimsForOwner } from '../services/claimsService.js';

const router = Router();

const CreateBody = z.object({
  listingId: z.string().uuid(),
  message: z.string().max(500).optional(),
});

const UpdateBody = z.object({
  status: z.enum(['accepted', 'completed', 'ghosted', 'cancelled']),
});

// POST /claims — request to pick up an item (verified users only).
router.post(
  '/',
  requireAuth,
  requireVerified,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = CreateBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'check the fields and try again?', 'BAD_INPUT');
    const claim = await createClaim({ profile: req.profile, ...parsed.data });
    res.status(201).json(claim);
  })
);

// PATCH /claims/:id — accept/complete/ghost (owner) or cancel (claimer).
router.patch(
  '/:id',
  requireAuth,
  requireVerified,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = UpdateBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, "that status doesn't make sense.", 'BAD_INPUT');
    const claim = await updateClaim({ profile: req.profile, claimId: req.params.id, nextStatus: parsed.data.status });
    res.json(claim);
  })
);

// GET /claims/listing/:listingId — owner views claims on their listing.
router.get(
  '/listing/:listingId',
  requireAuth,
  standardLimiter,
  asyncHandler(async (req, res) => {
    const claims = await listClaimsForOwner(req.profile, req.params.listingId);
    res.json({ claims });
  })
);

export default router;
