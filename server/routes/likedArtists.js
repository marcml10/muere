import express from 'express';
import { and, eq } from 'drizzle-orm';
import { requireDb } from '../database/database.js';
import { likedArtists } from '../database/schema.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { artistIdParamSchema, likeArtistBodySchema } from '../validation/schemas.js';
import { upsertArtist } from '../services/artists.js';
import { getUserLikedArtists } from '../services/library.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const artists = await getUserLikedArtists(req.user.id);
    res.json({ artists });
  } catch (error) {
    next(error);
  }
});

router.post('/', validateBody(likeArtistBodySchema), async (req, res, next) => {
  try {
    const { artist } = req.validatedBody;
    const db = requireDb();

    await db.transaction(async (tx) => {
      await upsertArtist(artist, tx);
      await tx
        .insert(likedArtists)
        .values({
          userId: req.user.id,
          artistId: artist.id,
        })
        .onConflictDoNothing();
    });

    res.status(201).json({ ok: true, artist });
  } catch (error) {
    next(error);
  }
});

router.delete(
  '/:artistId',
  validateParams(artistIdParamSchema),
  async (req, res, next) => {
    try {
      const { artistId } = req.validatedParams;
      const db = requireDb();

      await db
        .delete(likedArtists)
        .where(and(eq(likedArtists.userId, req.user.id), eq(likedArtists.artistId, artistId)));

      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
