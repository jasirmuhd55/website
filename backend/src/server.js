const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const app = require('./app');
const { prisma } = require('./config/db');

const PORT = Number(process.env.PORT || 5000);

async function ensureEnvAdminIfEmpty() {
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = String(process.env.ADMIN_PASSWORD || '');
  const adminName = String(process.env.ADMIN_NAME || 'Admin').trim();

  if (!adminEmail || !adminPassword) {
    return;
  }

  const adminCount = await prisma.admin.count();
  if (adminCount > 0) {
    return;
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  await prisma.admin.create({
    data: {
      name: adminName,
      email: adminEmail,
      password_hash: passwordHash,
      role: 'super_admin'
    }
  });
  console.log(`[DB] Created initial admin account from environment (${adminEmail}).`);
}

async function start() {
  try {
    await prisma.$connect();
    await ensureEnvAdminIfEmpty();
    console.log('[DB] MySQL connected via Prisma ORM.');
  } catch (err) {
    console.warn(
      '[DB] Warning: Could not connect to MySQL on boot:',
      err.message,
      '\nMake sure MySQL Server is running, DATABASE_URL is correct, and run `npx prisma db push`.'
    );
  }

  app.listen(PORT, () => {
    console.log(`[API] PureGlow backend listening on http://localhost:${PORT}`);
  });
}

start();
