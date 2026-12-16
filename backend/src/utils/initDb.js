const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

/**
 * Ensures the MySQL database, schema tables, seed catalog, and default admin exist.
 * Safe to run repeatedly on startup or via `npm run db:init`.
 */
async function ensureDatabaseInitialized() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = Number(process.env.DB_PORT || 3306);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'pureglow_db';

  const schemaPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true
  });

  try {
    await conn.query(schemaSql);
    await conn.query(`USE \`${dbName}\``);

    // Seed default admin account if not already present
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@pureglow.com';
    const adminName = process.env.ADMIN_NAME || 'PureGlow Admin';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';

    const [existing] = await conn.query(
      'SELECT id FROM admins WHERE email = ? LIMIT 1',
      [adminEmail]
    );

    if (existing.length === 0) {
      const hash = await bcrypt.hash(adminPassword, 10);
      await conn.query(
        'INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [adminName, adminEmail, hash, 'super_admin']
      );
      console.log(`[DB] Seeded default admin account (${adminEmail})`);
    }
  } finally {
    await conn.end();
  }
}

module.exports = { ensureDatabaseInitialized };
