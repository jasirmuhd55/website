const { ensureDatabaseInitialized } = require('./initDb');

ensureDatabaseInitialized()
  .then(() => {
    console.log('[DB] Schema & seed data initialized successfully.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('[DB] Initialization failed:', err.message);
    process.exit(1);
  });
