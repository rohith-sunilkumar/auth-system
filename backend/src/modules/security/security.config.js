import dotenv from 'dotenv';
dotenv.config();

/**
 * Single Source of Truth for All Security Configurations
 */
const rawClientUrls = process.env.CLIENT_URLS || process.env.CLIENT_URL || 'http://localhost:5173';

/**
 * Parsed, normalized array of allowed client origins
 * Cleans trailing slashes, converts to lower case, and filters empty strings
 */
export const allowedOrigins = rawClientUrls
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean)
  .map((url) => {
    try {
      return new URL(url).origin.toLowerCase();
    } catch {
      return url.toLowerCase().replace(/\/+$/, '');
    }
  });

/**
 * Normalize incoming origin or referer header
 * @param {string} origin Raw header string
 * @returns {string|null} Normalized origin
 */
export const normalizeOrigin = (origin) => {
  if (!origin) return null;
  try {
    return new URL(origin).origin.toLowerCase();
  } catch {
    return origin.toLowerCase().replace(/\/+$/, '');
  }
};

/**
 * Checks if an origin is permitted (Supports exact matching and wildcard subdomains like .example.com)
 * @param {string} origin Raw or normalized origin string
 * @returns {boolean} True if allowed
 */
export const isOriginAllowed = (origin) => {
  if (!origin) return true; // Permitted for non-browser API clients (cURL, Postman, Native iOS/Android)

  const normalized = normalizeOrigin(origin);

  return allowedOrigins.some((allowed) => {
    if (allowed.startsWith('.')) {
      // Multi-tenant subdomain wildcard matching (e.g., .example.com)
      return normalized.endsWith(allowed) || normalized === `https://${allowed.slice(1)}` || normalized === `http://${allowed.slice(1)}`;
    }
    return normalized === allowed;
  });
};
