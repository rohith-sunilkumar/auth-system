import AuthService from '../services/auth.service.js';

/**
 * Scheduled Cleanup Job
 * Runs every hour to purge expired and revoked refresh tokens from MySQL
 */
export const startCleanupJob = () => {
  const ONE_HOUR = 60 * 60 * 1000;

  console.log('⏰ Initializing automated token cleanup cron job (runs hourly)...');

  // Run cleanup once on server startup after 10 seconds
  setTimeout(async () => {
    try {
      await AuthService.revokeExpiredTokens();
    } catch (error) {
      console.error('⚠️ Initial token cleanup error:', error.message);
    }
  }, 10000);

  // Interval timer running every hour
  setInterval(async () => {
    try {
      console.log('🧹 Executing scheduled token cleanup...');
      await AuthService.revokeExpiredTokens();
    } catch (error) {
      console.error('⚠️ Scheduled token cleanup error:', error.message);
    }
  }, ONE_HOUR);
};
