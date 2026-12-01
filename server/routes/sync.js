import crypto from 'node:crypto';
import express from 'express';
import { eq, sql } from 'drizzle-orm';
import { requireDb } from '../database/database.js';
import {
  likedArtists,
  likedSongs,
  listeningHistory,
  playlistTracks,
  playlists,
} from '../database/schema.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateBody } from '../middleware/validate.js';
import { syncBodySchema } from '../validation/schemas.js';
import { upsertArtists } from '../services/artists.js';
import { upsertTracks } from '../services/tracks.js';
import {
  getUserHistory,
  getUserLikedArtists,
  getUserLikes,
  getUserPlaylists,
} from '../services/library.js';

const router = express.Router();

const safeDate = (isoString) => {
  if (!isoString) return new Date();
  const parsed = new Date(isoString);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

router.post('/sync', requireAuth, validateBody(syncBodySchema), async (req, res, next) => {
  try {
    const {
      likedSongs: guestLikes,
      likedArtists: guestLikedArtists,
      playlists: guestPlaylists,
      history: guestHistory,
    } = req.validatedBody;
    const db = requireDb();
    const userId = req.user.id;

    const merged = await db.transaction(async (tx) => {
      const allTracks = [
        ...guestLikes,
        ...guestPlaylists.flatMap((folder) => folder.songs || []),
        ...guestHistory,
      ];
      await upsertTracks(allTracks, tx);
      await upsertArtists(guestLikedArtists, tx);

      if (guestLikes.length > 0) {
        await tx
          .insert(likedSongs)
          .values(
            guestLikes.map((song) => ({
              userId,
              trackId: song.id,
              likedAt: safeDate(song.likedAt),
            }))
          )
          .onConflictDoNothing();
      }

      if (guestLikedArtists.length > 0) {
        await tx
          .insert(likedArtists)
          .values(
            guestLikedArtists.map((artist) => ({
              userId,
              artistId: artist.id,
              likedAt: safeDate(artist.likedAt),
            }))
          )
          .onConflictDoNothing();
      }

      for (const folder of guestPlaylists) {
        const [existing] = await tx
          .select({ id: playlists.id, userId: playlists.userId })
          .from(playlists)
          .where(eq(playlists.id, folder.id))
          .limit(1);

        let targetPlaylistId = folder.id;
        if (existing && existing.userId !== userId) {
          targetPlaylistId = crypto.randomUUID();
        }

        if (!existing || existing.userId !== userId) {
          await tx
            .insert(playlists)
            .values({
              id: targetPlaylistId,
              userId,
              name: folder.name,
              createdAt: safeDate(folder.createdAt),
            })
            .onConflictDoNothing();
        }

        const songs = folder.songs || [];
        if (songs.length > 0) {
          await tx
            .insert(playlistTracks)
            .values(
              songs.map((song, idx) => ({
                playlistId: targetPlaylistId,
                trackId: song.id,
                position: idx,
              }))
            )
            .onConflictDoNothing();
        }
      }

      for (const item of guestHistory) {
        const playedAt = safeDate(item.playedAt);
        await tx
          .insert(listeningHistory)
          .values({
            userId,
            trackId: item.id,
            plays: 1,
            lastPlayed: playedAt,
          })
          .onConflictDoUpdate({
            target: [listeningHistory.userId, listeningHistory.trackId],
            set: {
              lastPlayed: sql`greatest(${listeningHistory.lastPlayed}, ${playedAt})`,
            },
          });
      }

      const [likes, userLikedArtists, userPlaylists, history] = await Promise.all([
        getUserLikes(userId, tx),
        getUserLikedArtists(userId, tx),
        getUserPlaylists(userId, tx),
        getUserHistory(userId, 50, tx),
      ]);

      return { likedSongs: likes, likedArtists: userLikedArtists, playlists: userPlaylists, history };
    });

    res.json(merged);
  } catch (error) {
    next(error);
  }
});

export default router;
