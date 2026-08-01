/**
 * Helper to build secure HttpOnly Refresh Cookie Configuration
 */
export const getRefreshCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true, // Prevated XSS access (document.cookie)
    secure: isProduction, // HTTPS only in production
    sameSite: isProduction ? 'strict' : 'lax', // Strict in prod, Lax for local dev
    path: '/api/v1/auth', // Scope cookie strictly to auth routes
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
  };
};

/**
 * Helper to build Cookie Configuration for clearing cookies (omits maxAge to satisfy Express v5 standards)
 */
export const getClearCookieOptions = () => {
  const { maxAge, ...clearOptions } = getRefreshCookieOptions();
  return clearOptions;
};
