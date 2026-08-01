import { allowedOrigins } from './security.config.js';

export const getCspDirectives = () => {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'", ...allowedOrigins],
      objectSrc: ["'none'"],
      ...(isProduction && { upgradeInsecureRequests: [] }),
    },
  };
};
