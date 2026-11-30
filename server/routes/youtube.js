import express from 'express';
import {
  getChannelContent,
  getRecentSearches,
  getTrendingWorldwide,
  getYouTubePlaylistTracks,
  logSearchQuery,
  removeRecentSearch,
  resolveChannelContent,
  searchYouTube,
} from '../services/youtube.js';
import { suggestRecordings } from '../services/musicbrainz.js';
import { optionalAuth, requireAuth } from '../middleware/requireAuth.js';
import { searchLimiter, suggestLimiter } from '../middleware/rateLimit.js';
import { validateParams, validateQuery } from '../middleware/validate.js';
import {
  channelContentQuerySchema,
  channelIdParamSchema,
  channelResolveQuerySchema,
  searchQuerySchema,
  youtubePlaylistParamSchema,
} from '../validation/schemas.js';

const router = express.Router();

router.get(
  '/suggest',
  suggestLimiter,
  validateQuery(searchQuerySchema),
  async (req, res, next) => {
    try {
      const { q } = req.validatedQuery;
      const suggestions = await suggestRecordings(q);
      res.json({ suggestions });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/search',
  searchLimiter,
  optionalAuth,
  validateQuery(searchQuerySchema),
  async (req, res, next) => {
    try {
      const { q, title, artist, durationMs } = req.validatedQuery;
      const results = await searchYouTube(q, { title, artist, durationMs });
      void logSearchQuery(q, req.user?.id || null);
      res.json(results);
    } catch (error) {
      next(error);
    }
  }
);

router.get('/recent-searches', optionalAuth, async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return res.json({ searches: [] });
    }
    const recent = await getRecentSearches(req.user.id, 10);
    return res.json({ searches: recent });
  } catch (error) {
    return next(error);
  }
});

router.delete('/recent-searches', requireAuth, async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    await removeRecentSearch(req.user.id, q);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

router.get('/trending', async (req, res, next) => {
  try {
    const data = await getTrendingWorldwide();
    res.json(data);
  } catch (error) {
    next(error);
  }
});

router.get(
  '/channels/resolve',
  searchLimiter,
  validateQuery(channelResolveQuerySchema),
  async (req, res, next) => {
    try {
      const { videoId, name } = req.validatedQuery;
      const data = await resolveChannelContent({ videoId, name });
      res.json(data);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/channels/:channelId',
  searchLimiter,
  validateParams(channelIdParamSchema),
  validateQuery(channelContentQuerySchema),
  async (req, res, next) => {
    try {
      const { channelId } = req.validatedParams;
      const { uploadsId } = req.validatedQuery;
      const data = await getChannelContent(channelId, uploadsId);
      res.json(data);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/youtube-playlists/:playlistId',
  searchLimiter,
  validateParams(youtubePlaylistParamSchema),
  async (req, res, next) => {
    try {
      const { playlistId } = req.validatedParams;
      const data = await getYouTubePlaylistTracks(playlistId);
      res.json(data);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
