import express from 'express';
import { and, eq, sql } from 'drizzle-orm';
import { requireDb } from '../database/database.js';
import { listeningHistory } from '../database/schema.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import {
  historyEventSchema,
  historyQuerySchema,
  trackIdParamSchema,
} from '../validation/schemas.js';
import { upsertTrack } from '../services/tracks.js';
import { getUserHistory } from '../services/library.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', validateQuery(historyQuerySchema), async (req, res, next) => {
  try {
    const { limit } = req.validatedQuery;
    const tracks = await getUserHistory(req.user.id, limit);
    res.json({ tracks });
  } catch (error) {
    next(error);
  }
});

router.post('/', validateBody(historyEventSchema), async (req, res, next) => {
  try {
    const { track, event } = req.validatedBody;
    const db = requireDb();

    const playInc = event === 'play' ? 1 : 0;
    const skipInc = event === 'skip' ? 1 : 0;
    const completeInc = event === 'complete' ? 1 : 0;
    const now = new Date();

    await db.transaction(async (tx) => {
      await upsertTrack(track, tx);
      await tx
        .insert(listeningHistory)
        .values({
          userId: req.user.id,
          trackId: track.id,
          plays: playInc,
          skips: skipInc,
          completions: completeInc,
          lastPlayed: now,
        })
        .onConflictDoUpdate({
          target: [listeningHistory.userId, listeningHistory.trackId],
          set: {
            plays: sql`${listeningHistory.plays} + ${playInc}`,
            skips: sql`${listeningHistory.skips} + ${skipInc}`,
            completions: sql`${listeningHistory.completions} + ${completeInc}`,
            lastPlayed: now,
          },
        });
    });

    res.status(201).json({ ok: true });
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
        .delete(listeningHistory)
        .where(and(eq(listeningHistory.userId, req.user.id), eq(listeningHistory.trackId, trackId)));

      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  }
);

router.delete('/', async (req, res, next) => {
  try {
    const db = requireDb();
    await db.delete(listeningHistory).where(eq(listeningHistory.userId, req.user.id));
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export default router;
