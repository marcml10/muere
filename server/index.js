import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './auth/auth.js';
import { isDatabaseConfigured } from './database/database.js';
import { apiLimiter, authLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRoutes from './routes/health.js';
import youtubeRoutes from './routes/youtube.js';
import meRoutes from './routes/me.js';
import likesRoutes from './routes/likes.js';
import likedArtistsRoutes from './routes/likedArtists.js';
import playlistsRoutes from './routes/playlists.js';
import historyRoutes from './routes/history.js';
import syncRoutes from './routes/sync.js';
import profileRoutes from './routes/profile.js';
import { initTrendingScheduler } from './services/youtube.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const frontendOrigin = process.env.FRONTEND_URL
  ? (/^https?:\/\//.test(process.env.FRONTEND_URL)
      ? process.env.FRONTEND_URL
      : `https://${process.env.FRONTEND_URL}`)
  : 'http://localhost:5173';

const allowedOrigins = new Set([
  frontendOrigin,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

// Better Auth must be mounted before express.json()
const authHandler = auth ? toNodeHandler(auth) : null;
app.all('/api/auth/*splat', authLimiter, (req, res, next) => {
  if (!authHandler) {
    return res.status(503).json({
      error: 'Authentication is not configured (missing DATABASE_URL)',
      code: 'AUTH_UNCONFIGURED',
    });
  }
  return authHandler(req, res).catch(next);
});

app.use(express.json({ limit: '1mb' }));
app.use('/api', apiLimiter);

app.use('/api', healthRoutes);
app.use('/api', youtubeRoutes);
app.use('/api', meRoutes);
app.use('/api/likes', likesRoutes);
app.use('/api/liked-artists', likedArtistsRoutes);
app.use('/api/playlists', playlistsRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api', syncRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  if (!isDatabaseConfigured()) {
    console.warn('[Database] DATABASE_URL not set; DB-backed library & auth routes disabled.');
  }
  initTrendingScheduler();
});
