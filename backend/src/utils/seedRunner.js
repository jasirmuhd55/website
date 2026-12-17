const { prisma } = require('../config/db');
const { ensureDatabaseInitialized } = require('./initDb');

ensureDatabaseInitialized()
  .then(async () => {
    console.log('[DB] Schema & seed data initialized successfully.');
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[DB] Initialization failed:', err.message);
    await prisma.$disconnect();
    process.exit(1);
  });
