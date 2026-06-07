import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { writeLimiter, standardLimiter } from '../middleware/rateLimiter.js';
import {
  createListing,
  getListingById,
  updateListing,
  deleteListing,
} from '../services/listingsService.js';

const router = Router();

const CATEGORIES = ['furniture', 'electronics', 'textbooks', 'clothing', 'dorm', 'other'];
const CONDITIONS = ['new', 'like_new', 'good', 'fair', 'rough'];

const CreateBody = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(2000).optional(),
  category: z.enum(CATEGORIES),
  condition: z.enum(CONDITIONS).optional(),
  isDropZone: z.boolean().optional(),
  imageKeys: z.array(z.string()).max(8).optional(),
});

const UpdateBody = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(2000).optional(),
  category: z.enum(CATEGORIES).optional(),
  condition: z.enum(CONDITIONS).optional(),
  status: z.enum(['active', 'claimed', 'expired', 'removed']).optional(),
});

// POST /listings — create. NOT gated by requireVerified (this is how users
// become verified). Posting the 3rd qualifying listing flips is_verified.
router.post(
  '/',
  requireAuth,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = CreateBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'check the fields and try again?', 'BAD_INPUT');
    const listing = await createListing({ profile: req.profile, input: parsed.data });
    res.status(201).json(listing);
  })
);

// GET /listings/:id — detail (counts a view).
router.get(
  '/:id',
  requireAuth,
  standardLimiter,
  asyncHandler(async (req, res) => {
    const listing = await getListingById(req.params.id, req.user.id);
    res.json(listing);
  })
);

// PATCH /listings/:id — owner only.
router.patch(
  '/:id',
  requireAuth,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const parsed = UpdateBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'check the fields and try again?', 'BAD_INPUT');
    const listing = await updateListing({ id: req.params.id, ownerId: req.user.id, patch: parsed.data });
    res.json(listing);
  })
);

// DELETE /listings/:id — owner only (soft delete).
router.delete(
  '/:id',
  requireAuth,
  writeLimiter,
  asyncHandler(async (req, res) => {
    const result = await deleteListing({ id: req.params.id, ownerId: req.user.id });
    res.json(result);
  })
);

export default router;
