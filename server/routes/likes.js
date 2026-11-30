import express from 'express';
import { and, eq } from 'drizzle-orm';
import { requireDb } from '../database/database.js';
import { likedSongs } from '../database/schema.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { likeBodySchema, trackIdParamSchema } from '../validation/schemas.js';
import { upsertTrack } from '../services/tracks.js';
import { getUserLikes } from '../services/library.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const tracks = await getUserLikes(req.user.id);
    res.json({ tracks });
  } catch (error) {
    next(error);
  }
});

router.post('/', validateBody(likeBodySchema), async (req, res, next) => {
  try {
    const { track } = req.validatedBody;
    const db = requireDb();

    await db.transaction(async (tx) => {
      await upsertTrack(track, tx);
      await tx
        .insert(likedSongs)
        .values({
          userId: req.user.id,
          trackId: track.id,
        })
        .onConflictDoNothing();
    });

    res.status(201).json({ ok: true, track });
  } catch (error) {
    next(error);
  }
});

router.delete(
  '/:trackId',
  validateParams(trackIdParamSchema),
  async (req, res, next) => {
    try {
      const { trackId } = req.validatedParams;
      const db = requireDb();

      await db
        .delete(likedSongs)
        .where(and(eq(likedSongs.userId, req.user.id), eq(likedSongs.trackId, trackId)));

      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
