import { Sequelize } from 'sequelize';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const { DB_HOST, DB_PORT, DB_USER, DB_NAME } = process.env;
const DB_PASS = process.env.DB_PASS || process.env.DB_PASSWORD || '';

// 1. Function to create MySQL database automatically if it does not exist
export const createDatabaseIfNotExists = async () => {
  try {
    const connection = await mysql.createConnection({
      host: DB_HOST || 'localhost',
      port: DB_PORT || 3306,
      user: DB_USER || 'root',
      password: DB_PASS,
    });

    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME || 'auth_db'}\`;`);
    await connection.end();
    console.log(`✅ Database '${DB_NAME}' verified / auto-created.`);
  } catch (error) {
    console.error('❌ Failed to verify/create database:', error.message);
    throw error;
  }
};

// 2. Initialize Sequelize ORM Instance (Disable raw SQL query spam in console)
export const sequelize = new Sequelize(
  DB_NAME || 'auth_db',
  DB_USER || 'root',
  DB_PASS,
  {
    host: DB_HOST || 'localhost',
    port: DB_PORT || 3306,
    dialect: 'mysql',
    logging: false, // Disables verbose raw SQL query logging in terminal
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    timezone: '+00:00', // Store dates in UTC
  }
);

// 3. Connect DB Function
export const connectDB = async () => {
  try {
    await createDatabaseIfNotExists();
    await sequelize.authenticate();
    console.log('✅ MySQL Database connected successfully via Sequelize.');
  } catch (error) {
    console.error('❌ Unable to connect to MySQL database:', error.message);
    process.exit(1);
  }
};
