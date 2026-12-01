import { z } from 'zod';

export const trackSchema = z.object({
  id: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(300),
  artist: z.string().trim().min(1).max(200).default('Unknown artist'),
  channelId: z.string().trim().max(64).nullable().optional(),
  thumbnailUrl: z.string().trim().max(1000).nullable().optional(),
  duration: z.coerce.number().int().min(0).max(86400).optional().default(0),
  viewCount: z.coerce.number().int().min(0).optional().default(0),
});

export const artistSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  thumbnailUrl: z.string().trim().max(1000).nullable().optional(),
  subscriberCount: z.coerce.number().int().min(0).optional().default(0),
  uploadsPlaylistId: z.string().trim().max(64).nullable().optional(),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, "Query parameter 'q' is required").max(120),
  title: z.string().trim().max(200).optional(),
  artist: z.string().trim().max(200).optional(),
  durationMs: z.coerce.number().int().min(0).max(86_400_000).optional(),
});

export const channelIdParamSchema = z.object({
  channelId: z.string().trim().min(1).max(64),
});

export const channelContentQuerySchema = z.object({
  uploadsId: z.string().trim().max(64).optional(),
});

export const channelResolveQuerySchema = z
  .object({
    videoId: z.string().trim().max(64).optional(),
    name: z.string().trim().max(200).optional(),
  })
  .refine((data) => Boolean(data.videoId || data.name), {
    message: 'videoId or name is required',
  });

export const youtubePlaylistParamSchema = z.object({
  playlistId: z.string().trim().min(1).max(64),
});

export const trackIdParamSchema = z.object({
  trackId: z.string().trim().min(1).max(64),
});

export const artistIdParamSchema = z.object({
  artistId: z.string().trim().min(1).max(64),
});

export const playlistIdParamSchema = z.object({
  id: z.string().trim().min(1).max(100),
});

export const playlistTrackParamsSchema = z.object({
  id: z.string().trim().min(1).max(100),
  trackId: z.string().trim().min(1).max(64),
});

export const likeBodySchema = z.object({
  track: trackSchema,
});

export const likeArtistBodySchema = z.object({
  artist: artistSchema,
});

export const playlistCreateSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  name: z.string().trim().min(1).max(80),
});

export const playlistUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export const playlistTrackBodySchema = z.object({
  track: trackSchema,
});

export const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});

export const historyEventSchema = z.object({
  track: trackSchema,
  event: z.enum(['play', 'skip', 'complete']).optional().default('play'),
});

export const syncBodySchema = z.object({
  likedSongs: z
    .array(
      trackSchema.extend({
        likedAt: z.string().optional(),
      })
    )
    .max(500)
    .optional()
    .default([]),
  likedArtists: z
    .array(
      artistSchema.extend({
        likedAt: z.string().optional(),
      })
    )
    .max(500)
    .optional()
    .default([]),
  playlists: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(100),
        name: z.string().trim().min(1).max(80),
        createdAt: z.string().optional(),
        songs: z.array(trackSchema).max(500).optional().default([]),
      })
    )
    .max(100)
    .optional()
    .default([]),
  history: z
    .array(
      trackSchema.extend({
        playedAt: z.string().optional(),
      })
    )
    .max(100)
    .optional()
    .default([]),
});

const optionalProfileText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((val) => (val ? val : ''));

const profileTagList = (maxItemLength = 60, maxItems = 25) =>
  z
    .array(z.string().trim().min(1).max(maxItemLength))
    .max(maxItems)
    .optional()
    .default([])
    .transform((items) => {
      const seen = new Set();
      const result = [];
      for (const item of items) {
        const key = item.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          result.push(item);
        }
      }
      return result;
    });

export const profileUpdateSchema = z.object({
  displayName: optionalProfileText(80),
  handle: optionalProfileText(40).transform((val) => val.replace(/^@+/, '')),
  location: optionalProfileText(100),
  bio: optionalProfileText(500),
  currentVibe: optionalProfileText(80),
  favoriteGenres: profileTagList(50, 25),
  favoriteArtists: profileTagList(80, 30),
  favoriteSong: optionalProfileText(160),
  favoriteAlbum: optionalProfileText(160),
  favoriteDecade: optionalProfileText(30),
  preferredLanguages: profileTagList(40, 20),
  listeningTime: optionalProfileText(50),
  listeningMood: profileTagList(40, 20),
  listeningDevice: optionalProfileText(50),
  discoveryStyle: optionalProfileText(60),
  soundPreference: optionalProfileText(60),
  dreamConcert: optionalProfileText(160),
  guiltyPleasure: optionalProfileText(160),
  firstMemory: optionalProfileText(160),
});
