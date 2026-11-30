import express from 'express';
import { eq } from 'drizzle-orm';
import { requireDb } from '../database/database.js';
import { userProfiles } from '../database/schema.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateBody } from '../middleware/validate.js';
import { profileUpdateSchema } from '../validation/schemas.js';

const router = express.Router();

router.use(requireAuth);

const formatProfile = (row, fallbackName = '') => ({
  displayName: row?.displayName ?? fallbackName ?? '',
  handle: row?.handle ?? '',
  location: row?.location ?? '',
  bio: row?.bio ?? '',
  currentVibe: row?.currentVibe ?? '',
  favoriteGenres: Array.isArray(row?.favoriteGenres) ? row.favoriteGenres : [],
  favoriteArtists: Array.isArray(row?.favoriteArtists) ? row.favoriteArtists : [],
  favoriteSong: row?.favoriteSong ?? '',
  favoriteAlbum: row?.favoriteAlbum ?? '',
  favoriteDecade: row?.favoriteDecade ?? '',
  preferredLanguages: Array.isArray(row?.preferredLanguages) ? row.preferredLanguages : [],
  listeningTime: row?.listeningTime ?? '',
  listeningMood: Array.isArray(row?.listeningMood) ? row.listeningMood : [],
  listeningDevice: row?.listeningDevice ?? '',
  discoveryStyle: row?.discoveryStyle ?? '',
  soundPreference: row?.soundPreference ?? '',
  dreamConcert: row?.dreamConcert ?? '',
  guiltyPleasure: row?.guiltyPleasure ?? '',
  firstMemory: row?.firstMemory ?? '',
  updatedAt: row?.updatedAt ?? null,
});

router.get('/', async (req, res, next) => {
  try {
    const db = requireDb();
    const [row] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, req.user.id))
      .limit(1);

    res.json({
      profile: formatProfile(row, req.user.name || ''),
      hasSavedProfile: Boolean(row),
    });
  } catch (error) {
    next(error);
  }
});

router.patch('/', validateBody(profileUpdateSchema), async (req, res, next) => {
  try {
    const db = requireDb();
    const data = req.validatedBody;
    const now = new Date();

    const [saved] = await db
      .insert(userProfiles)
      .values({
        userId: req.user.id,
        ...data,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          ...data,
          updatedAt: now,
        },
      })
      .returning();

    res.json({
      profile: formatProfile(saved, req.user.name || ''),
      hasSavedProfile: true,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
