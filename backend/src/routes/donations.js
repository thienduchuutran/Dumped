import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { strictLimiter, standardLimiter } from '../middleware/rateLimiter.js';
import { getClock, recordDonation } from '../services/donationsService.js';

const router = Router();

const DonateBody = z.object({
  amountCents: z.number().int().min(0),
  daysAdded: z.number().int().min(0).optional(),
  donorName: z.string().max(60).optional(),
  donorMessage: z.string().max(280).optional(),
  externalRef: z.string().max(120).optional(),
});

// GET /donations/clock — public death-clock state.
router.get(
  '/clock',
  standardLimiter,
  asyncHandler(async (_req, res) => {
    const clock = await getClock();
    res.json(clock);
  })
);

// POST /donations — record a donation + extend the clock + broadcast.
// WARNING: currently open. Before real money flows, gate this behind the
// payment provider's webhook signature (see docs/agents/known-quirks.md).
router.post(
  '/',
  strictLimiter,
  asyncHandler(async (req, res) => {
    const parsed = DonateBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'that donation looks off. try again?', 'BAD_INPUT');
    const result = await recordDonation(parsed.data);
    res.status(201).json(result);
  })
);

export default router;
