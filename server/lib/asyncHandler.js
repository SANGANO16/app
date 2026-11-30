// server/lib/asyncHandler.js — wraps async Express route handlers so a rejected
// promise is forwarded to Express 4's error middleware via next(err).
// Express 4 does not catch rejections thrown inside async route handlers.
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch((err) => next(err));
};
