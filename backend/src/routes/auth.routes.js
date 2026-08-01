import express from 'express';
import rateLimit from 'express-rate-limit';
import * as authController from '../controllers/auth.controller.js';
import { registerValidation, loginValidation } from '../validators/auth.validator.js';
import validate from '../middleware/validate.middleware.js';
import { authenticateUser } from '../middleware/auth.middleware.js';
import { verifyCsrfOrigin } from '../middleware/csrf.middleware.js';

const router = express.Router();

// General Rate Limiter for Registration
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: {
    success: false,
    message: 'Too many registration attempts from this IP, please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Dedicated Rate Limiter for Login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Dedicated Rate Limiter for Refresh Endpoint (30-60 requests / 15m)
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 60, // allow up to 60 refresh requests per 15 minutes per IP
  message: {
    success: false,
    message: 'Too many token refresh requests. Please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Public Routes
router.post('/register', authLimiter, registerValidation, validate, authController.register);
router.post('/login', loginLimiter, loginValidation, validate, authController.login);
router.post('/refresh', refreshLimiter, verifyCsrfOrigin, authController.refresh);
router.post('/logout', verifyCsrfOrigin, authController.logout);

// Protected Routes (Requires Access Token)
router.get('/me', authenticateUser, authController.getMe);
router.post('/change-password', authenticateUser, authController.changePassword);
router.get('/sessions', authenticateUser, authController.getSessions);
router.delete('/sessions/:sessionId', authenticateUser, authController.deleteSession);
router.post('/logout-all', authenticateUser, authController.logoutAll);

export default router;
