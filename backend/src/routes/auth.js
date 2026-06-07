import { Router } from 'express';
import { z } from 'zod';
import { supabase } from '../config/supabase.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { strictLimiter } from '../middleware/rateLimiter.js';

const router = Router();

const VerifyEmailBody = z.object({ email: z.string().email() });

// POST /auth/verify-email
// The .edu gate: extract the domain, match it to a campus, reject if unknown.
// Always do this server-side; never trust a client-supplied campus_id.
router.post(
  '/verify-email',
  strictLimiter,
  asyncHandler(async (req, res) => {
    const parsed = VerifyEmailBody.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'enter a real email yeah?', 'BAD_EMAIL');

    const email = parsed.data.email.toLowerCase().trim();
    const domain = email.split('@')[1];
    if (!domain) throw new ApiError(400, 'enter a real email yeah?', 'BAD_EMAIL');

    const { data: campus, error } = await supabase
      .from('campuses')
      .select('id, name')
      .eq('email_domain', domain)
      .maybeSingle();

    if (error) throw new ApiError(500, "that didn't work lol. try again?", 'CAMPUS_LOOKUP');
    if (!campus) {
      throw new ApiError(400, "Hmm, your school isn't on here yet. We're working on it.", 'NO_CAMPUS');
    }

    res.json({ ok: true, campus: { id: campus.id, name: campus.name } });
  })
);

export default router;
