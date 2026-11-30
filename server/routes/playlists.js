import crypto from 'node:crypto';
import express from 'express';
import { and, eq, sql } from 'drizzle-orm';
import { requireDb } from '../database/database.js';
import { playlistTracks, playlists } from '../database/schema.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import {
  playlistCreateSchema,
  playlistIdParamSchema,
  playlistTrackBodySchema,
  playlistTrackParamsSchema,
  playlistUpdateSchema,
} from '../validation/schemas.js';
import { upsertTrack } from '../services/tracks.js';
import { getUserPlaylists } from '../services/library.js';

const router = express.Router();

router.use(requireAuth);

const assertPlaylistOwner = async (db, playlistId, userId) => {
  const [found] = await db
    .select()
    .from(playlists)
    .where(and(eq(playlists.id, playlistId), eq(playlists.userId, userId)))
    .limit(1);

  if (!found) {
    throw new HttpError(404, 'Playlist not found', 'PLAYLIST_NOT_FOUND');
  }
  return found;
};

router.get('/', async (req, res, next) => {
  try {
    const folders = await getUserPlaylists(req.user.id);
    res.json({ playlists: folders });
  } catch (error) {
    next(error);
  }
});

router.post('/', validateBody(playlistCreateSchema), async (req, res, next) => {
  try {
    const { id, name } = req.validatedBody;
    const db = requireDb();

    let playlistId = id || crypto.randomUUID();
    if (id) {
      const [conflict] = await db
        .select({ userId: playlists.userId })
        .from(playlists)
        .where(eq(playlists.id, id))
        .limit(1);
      if (conflict && conflict.userId !== req.user.id) {
        playlistId = crypto.randomUUID();
      }
    }

    const [created] = await db
      .insert(playlists)
      .values({
        id: playlistId,
        userId: req.user.id,
        name,
      })
      .onConflictDoUpdate({
        target: playlists.id,
        set: { name, updatedAt: new Date() },
      })
      .returning();

    res.status(201).json({
      playlist: {
        id: created.id,
        name: created.name,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
        songs: [],
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch(
  '/:id',
  validateParams(playlistIdParamSchema),
  validateBody(playlistUpdateSchema),
  async (req, res, next) => {
    try {
      const { id } = req.validatedParams;
      const { name } = req.validatedBody;
      const db = requireDb();

      const [updated] = await db
        .update(playlists)
        .set({ name, updatedAt: new Date() })
        .where(and(eq(playlists.id, id), eq(playlists.userId, req.user.id)))
        .returning();

      if (!updated) {
        throw new HttpError(404, 'Playlist not found', 'PLAYLIST_NOT_FOUND');
      }

      res.json({ playlist: updated });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:id',
  validateParams(playlistIdParamSchema),
  async (req, res, next) => {
    try {
      const { id } = req.validatedParams;
      const db = requireDb();

      const deleted = await db
        .delete(playlists)
        .where(and(eq(playlists.id, id), eq(playlists.userId, req.user.id)))
        .returning({ id: playlists.id });

      if (deleted.length === 0) {
        throw new HttpError(404, 'Playlist not found', 'PLAYLIST_NOT_FOUND');
      }

      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:id/tracks',
  validateParams(playlistIdParamSchema),
  validateBody(playlistTrackBodySchema),
  async (req, res, next) => {
    try {
      const { id } = req.validatedParams;
      const { track } = req.validatedBody;
      const db = requireDb();

      await db.transaction(async (tx) => {
        await assertPlaylistOwner(tx, id, req.user.id);
        await upsertTrack(track, tx);

        const [posRow] = await tx
          .select({ maxPos: sql`coalesce(max(${playlistTracks.position}), -1)` })
          .from(playlistTracks)
          .where(eq(playlistTracks.playlistId, id));

        const nextPos = Number(posRow?.maxPos ?? -1) + 1;

        await tx
          .insert(playlistTracks)
          .values({
            playlistId: id,
            trackId: track.id,
            position: nextPos,
          })
          .onConflictDoNothing();

        await tx.update(playlists).set({ updatedAt: new Date() }).where(eq(playlists.id, id));
      });

      res.status(201).json({ ok: true, track });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:id/tracks/:trackId',
  validateParams(playlistTrackParamsSchema),
  async (req, res, next) => {
    try {
      const { id, trackId } = req.validatedParams;
      const db = requireDb();

      await db.transaction(async (tx) => {
        await assertPlaylistOwner(tx, id, req.user.id);
        await tx
          .delete(playlistTracks)
          .where(and(eq(playlistTracks.playlistId, id), eq(playlistTracks.trackId, trackId)));
        await tx.update(playlists).set({ updatedAt: new Date() }).where(eq(playlists.id, id));
      });

      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
