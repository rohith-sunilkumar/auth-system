import dotenv from 'dotenv';

dotenv.config();

const TOKEN_CONSTANTS = {
  ACCESS_TOKEN_EXPIRATION: process.env.ACCESS_TOKEN_EXPIRES || '15m',
  REFRESH_TOKEN_EXPIRATION: process.env.REFRESH_TOKEN_EXPIRES || '7d',
  REFRESH_COOKIE_NAME: 'refreshToken',
  REFRESH_COOKIE_PATH: '/api/auth/refresh',
  REFRESH_TOKEN_TTL_MS: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
};

export default TOKEN_CONSTANTS;
