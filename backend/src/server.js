import app from './app.js';
import { sequelize, connectDB } from './config/database.js';
import { startCleanupJob } from './utils/cleanup.job.js';
import dotenv from 'dotenv';

// Register models & associations
import './models/User.js';
import './models/RefreshToken.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // 1. Connect to Database
    await connectDB();

    // 2. Sync database models (Auto-alters table columns in dev)
    await sequelize.sync({ alter: true });
    console.log('✅ Sequelize models synchronized with database tables.');

    // 3. Start Scheduled Token Cleanup Job
    startCleanupJob();

    // 4. Start HTTP Server
    const server = app.listen(PORT, () => {
      console.log(`🚀 Server running in [${process.env.NODE_ENV || 'development'}] mode on port ${PORT}`);
      console.log(`🔗 API Base URL: http://localhost:${PORT}/api/auth`);
    });

    // Graceful Shutdown
    const shutdown = async (signal) => {
      console.log(`\n⚠️ Received ${signal}. Gracefully closing server and database pool...`);
      server.close(async () => {
        await sequelize.close();
        console.log('🔒 MySQL connection closed. Process exited.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
