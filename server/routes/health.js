import express from 'express';
import { checkDatabaseConnection } from '../database/database.js';
import { isAuthConfigured } from '../auth/auth.js';

const router = express.Router();

router.get('/health', async (req, res) => {
  const database = await checkDatabaseConnection();
  const statusCode = database === 'error' ? 503 : 200;

  res.status(statusCode).json({
    ok: database !== 'error',
    status: database === 'connected' ? 'ok' : database === 'unconfigured' ? 'degraded' : 'error',
    database,
    authConfigured: isAuthConfigured(),
    youtubeConfigured: Boolean(process.env.YOUTUBE_API_KEY),
  });
});

export default router;
