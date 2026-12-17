require('dotenv').config();

const app = require('./app');
const { ensureDatabaseInitialized } = require('./utils/initDb');

const PORT = Number(process.env.PORT || 5000);

async function start() {
  try {
    await ensureDatabaseInitialized();
    console.log('[DB] MySQL connected & schema verified.');
  } catch (err) {
    console.warn(
      '[DB] Warning: Could not auto-initialize MySQL on boot:',
      err.message,
      '\nMake sure MySQL Server is running and backend/.env credentials are correct.'
    );
  }

  app.listen(PORT, () => {
    console.log(`[API] PureGlow backend listening on http://localhost:${PORT}`);
  });
}

start();
