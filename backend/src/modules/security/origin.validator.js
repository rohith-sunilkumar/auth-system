import { isOriginAllowed, normalizeOrigin } from './security.config.js';

/**
 * Multi-Origin Validation Middleware
 * Checks Origin & Referer headers against normalized allowedOrigins list & subdomains
 */
export const verifyOrigin = (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin) {
    if (!isOriginAllowed(origin)) {
      console.warn(`🚨 CSRF Security Alert: Blocked request from unlisted origin: ${origin}`);
      return res.status(403).json({
        success: false,
        message: `CSRF Security Violation: Origin '${origin}' is not permitted.`,
      });
    }
  } else if (referer) {
    const normalizedRefererOrigin = normalizeOrigin(referer);
    if (!isOriginAllowed(normalizedRefererOrigin)) {
      console.warn(`🚨 CSRF Security Alert: Blocked request from unlisted referer: ${referer}`);
      return res.status(403).json({
        success: false,
        message: `CSRF Security Violation: Referer '${referer}' is not permitted.`,
      });
    }
  }

  next();
};
