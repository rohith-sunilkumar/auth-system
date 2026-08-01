import helmet from 'helmet';
import { getCspDirectives } from './csp.config.js';

export const helmetMiddleware = helmet({
  contentSecurityPolicy: getCspDirectives(),
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  referrerPolicy: { policy: 'no-referrer-when-downgrade' },
});
