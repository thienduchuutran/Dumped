import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { standardLimiter } from '../middleware/rateLimiter.js';
import { r2, R2_BUCKET, publicUrlFor } from '../config/r2.js';

const router = Router();

// Whitelisted upload types + their extensions. See docs/agents/storage.md.
const ALLOWED = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
};

const PRESIGN_TTL_SECONDS = 300; // 5 minutes

// GET /images/presign?filename=&contentType=
// Mints a short-lived presigned PUT URL. The image is uploaded directly to R2
// by the client and NEVER passes through this server.
router.get(
  '/presign',
  requireAuth,
  standardLimiter,
  asyncHandler(async (req, res) => {
    const contentType = String(req.query.contentType || '').toLowerCase();
    const ext = ALLOWED[contentType];
    if (!ext) {
      throw new ApiError(400, "that file type isn't allowed. use a normal photo?", 'BAD_CONTENT_TYPE');
    }

    // Key scheme: listings/<owner>/<random>.<ext>. We store the key, not the URL.
    const r2Key = `listings/${req.user.id}/${uuidv4()}.${ext}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: r2Key,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(r2, command, { expiresIn: PRESIGN_TTL_SECONDS });

    res.json({ uploadUrl, r2Key, publicUrl: publicUrlFor(r2Key) });
  })
);

export default router;
