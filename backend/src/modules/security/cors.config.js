import { allowedOrigins, isOriginAllowed } from './security.config.js';

export { allowedOrigins };

export const corsOptions = {
  origin: (origin, callback) => {
    // 1. Non-browser API clients (Postman, cURL, Mobile apps) send no Origin header
    if (!origin) {
      return callback(null, true);
    }

    // 2. Validate normalized origin against allowed list and subdomain rules
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }

    // 3. Reject forbidden origin with a structured custom error
    const corsError = new Error(`CORS Security Violation: Origin '${origin}' is not permitted.`);
    corsError.statusCode = 403;
    corsError.isCorsError = true;
    callback(corsError);
  },
  credentials: true, // Requires SameSite=None + Secure=true in production HTTPS
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'Accept', 'X-CSRF-Token'],
  exposedHeaders: ['X-Request-ID'],
};
