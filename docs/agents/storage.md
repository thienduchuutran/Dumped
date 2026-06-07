# docs/agents/storage.md

Read before touching image uploads, R2 keys, public URLs, or CORS.
Parent: [`AGENTS.md`](../../AGENTS.md).

## The rule: images never pass through the backend

Mobile uploads **directly to Cloudflare R2** using a short-lived presigned PUT
URL. The backend only (a) mints the presigned URL and (b) stores the resulting
key. This keeps the API server stateless and cheap and is the single most
important constraint in this domain.

## Upload flow

1. Mobile picks/compresses an image.
2. Mobile → `GET /images/presign?filename=<name>&contentType=<mime>`.
3. Backend (`routes/images.js` + `config/r2.js`) returns:
   ```json
   { "uploadUrl": "https://...presigned PUT...",
     "r2Key": "listings/<uuid>/<uuid>.jpg",
     "publicUrl": "https://<R2_PUBLIC_URL>/listings/<uuid>/<uuid>.jpg" }
   ```
   The presigned URL is valid **5 minutes**.
4. Mobile does a raw `PUT` of the bytes to `uploadUrl` with the same
   `Content-Type` it asked for. (No auth header on the PUT — the signature is
   the auth.)
5. Mobile creates the listing; the backend stores `r2Key` rows in
   `listing_images`. **We store the key, not the full URL** — public URLs are
   reconstructed as `${R2_PUBLIC_URL}/${r2Key}` so the domain can change.

## Key scheme

`listings/<listingOrOwnerUuid>/<randomUuid>.<ext>`

- Always namespaced under `listings/`.
- Random UUID filename prevents collisions and guessing.
- Keep the original extension for correct content negotiation on read.

## config/r2.js

An `@aws-sdk/client-s3` `S3Client` pointed at the R2 S3 endpoint
`https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com`, region `auto`. Presigning
uses `@aws-sdk/s3-request-presigner`. All values from env
(`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`,
`R2_PUBLIC_URL`). Never hardcode.

## CORS (must be set on the R2 bucket or PUTs fail from the app)

The bucket needs a CORS policy allowing `PUT` from the app origins. Exact JSON
is in the README R2 setup step. Symptom of missing CORS: presign succeeds, the
PUT fails with an opaque network/CORS error on device. See `known-quirks.md`.

## Validation

- Whitelist content types (`image/jpeg`, `image/png`, `image/webp`,
  `image/heic`). Reject others at presign time with a brand-voiced 400.
- The backend can't enforce size on a direct upload; the client compresses
  before upload, and (later) the moderation pass in `ml-service` can reject.

## When you change storage (workflow step 8)

Update this doc (key scheme / content types / CORS) and the README R2 step.
