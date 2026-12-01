import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import { auth, isAuthConfigured } from './auth/auth.js';
import { allowedOrigins, frontendOrigin, resolveAllowedRedirect } from './auth/origins.js';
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
    exposedHeaders: ['set-auth-token'],
  })
);

const redirectWithAuthError = (res, callbackURL, code, message) => {
  const target = new URL(callbackURL);
  target.searchParams.set('auth_error', code);
  if (message) {
    target.searchParams.set('error_description', message);
  }
  return res.redirect(302, target.toString());
};

// Initiate Google OAuth via top-level navigation so the OAuth state cookie is
// stored in a first-party context on the API domain regardless of 3P cookie rules.
app.get('/api/auth/google/start', authLimiter, async (req, res, next) => {
  const rawCallback = typeof req.query.callbackURL === 'string' ? req.query.callbackURL : '';
  const safeCallbackURL = rawCallback
    ? resolveAllowedRedirect(rawCallback, null)
    : frontendOrigin;

  if (!safeCallbackURL) {
    return res.status(400).json({
      error: 'Invalid callbackURL',
      code: 'INVALID_CALLBACK_URL',
    });
  }

  if (!auth || !isAuthConfigured()) {
    return redirectWithAuthError(
      res,
      safeCallbackURL,
      'AUTH_UNCONFIGURED',
      'Google sign-in is not configured on the server.'
    );
  }

  try {
    const response = await auth.api.signInSocial({
      body: {
        provider: 'google',
        callbackURL: safeCallbackURL,
        errorCallbackURL: safeCallbackURL,
      },
      headers: fromNodeHeaders(req.headers),
      asResponse: true,
    });

    const cookies =
      typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
    for (const cookie of cookies) {
      res.append('Set-Cookie', cookie);
    }

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.url) {
      return redirectWithAuthError(
        res,
        safeCallbackURL,
        payload?.code || 'OAUTH_START_FAILED',
        payload?.message || 'Unable to start Google sign-in.'
      );
    }

    return res.redirect(302, payload.url);
  } catch (err) {
    return next(err);
  }
});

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
