import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import compression from 'compression';
import dotenv from 'dotenv';

import { corsOptions } from './modules/security/cors.config.js';
import { helmetMiddleware } from './modules/security/helmet.config.js';
import authRoutes from './routes/auth.routes.js';
import errorHandler from './middleware/error.middleware.js';
import notFoundHandler from './middleware/notFound.middleware.js';

dotenv.config();

const app = express();

// 1. Security HTTP headers with dynamic Content Security Policy (CSP)
app.use(helmetMiddleware);

// 2. Dynamic CORS configuration & preflight OPTIONS handling
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// 3. Gzip Compression
app.use(compression());

// 4. HTTP Request Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// 5. Body Parsing Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 6. Cookie Parser Middleware
app.use(cookieParser(process.env.COOKIE_SECRET));

// Health Check Endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ success: true, status: 'OK', timestamp: new Date().toISOString() });
});

// API Routes (v1 Versioned)
app.use('/api/v1/auth', authRoutes);

// 404 Not Found Handler
app.use(notFoundHandler);

// Global Centralized Error Handler
app.use(errorHandler);

export default app;
