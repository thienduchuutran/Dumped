import { S3Client } from '@aws-sdk/client-s3';

// Cloudflare R2 is S3-compatible. We talk to it with the AWS S3 SDK pointed at
// the R2 endpoint. Images NEVER pass through this server — we only mint
// presigned PUT URLs and store the resulting key (see docs/agents/storage.md).
const {
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME,
  R2_PUBLIC_URL,
} = process.env;

if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
  throw new Error('Missing one or more R2_* env vars. See .env.example.');
}

export const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
});

export const R2_BUCKET = R2_BUCKET_NAME;

// Build the public URL for a stored key. We store keys, not URLs, so the public
// domain can change without a data migration.
export function publicUrlFor(r2Key) {
  if (!R2_PUBLIC_URL) return null;
  return `${R2_PUBLIC_URL.replace(/\/$/, '')}/${r2Key}`;
}
