// Central error handling. Services throw ApiError with a brand-voiced, safe
// message; everything else becomes a generic 500 that never leaks internals.
// See docs/agents/backend.md.

export class ApiError extends Error {
  constructor(status, message, code = 'ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// Wrap async route handlers so rejected promises route here instead of crashing
// the process. Every async handler MUST be wrapped with this.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// 404 for unmatched routes — on-brand.
export function notFound(req, res) {
  res.status(404).json({ error: { message: "can't find that. it might be gone lol.", code: 'NOT_FOUND' } });
}

// eslint-disable-next-line no-unused-vars -- Express needs the 4-arg signature
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { message: err.message, code: err.code } });
  }

  // Unknown error: log the real thing server-side, return a safe generic message.
  console.error('[unhandled]', err);
  return res.status(500).json({
    error: { message: "that didn't work lol. try again?", code: 'INTERNAL' },
  });
}
