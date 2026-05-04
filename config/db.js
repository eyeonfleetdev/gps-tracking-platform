import dotenv from 'dotenv';
dotenv.config();

import pkg from 'pg';
const { Pool } = pkg;

console.log("📦 DB CONFIG:", {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  db: process.env.DB_NAME
});

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'postgres',
  password: String(process.env.DB_PASSWORD || ''), // 🔥 FIX
  database: process.env.DB_NAME || 'eof_gps_tracking',
  port: parseInt(process.env.DB_PORT) || 5432,
});

// Export query (matches your service)
export const query = (text, params) => pool.query(text, params);
