import { sql } from 'drizzle-orm';
import { artists } from '../database/schema.js';
import { requireDb } from '../database/database.js';

const normalizeArtistRow = (artist) => ({
  id: String(artist.id),
  name: artist.name || 'Unknown artist',
  thumbnailUrl: artist.thumbnailUrl ?? null,
  subscriberCount: Number.isFinite(Number(artist.subscriberCount))
    ? Math.max(0, Math.floor(Number(artist.subscriberCount)))
    : 0,
  uploadsPlaylistId: artist.uploadsPlaylistId ?? null,
  updatedAt: new Date(),
});

export const upsertArtists = async (artistList, executor = requireDb()) => {
  const uniqueById = new Map();
  for (const item of artistList) {
    if (item?.id) {
      uniqueById.set(String(item.id), normalizeArtistRow(item));
    }
  }
  const rows = Array.from(uniqueById.values());
  if (rows.length === 0) return;

  await executor
    .insert(artists)
    .values(rows)
    .onConflictDoUpdate({
      target: artists.id,
      set: {
        name: sql`excluded.name`,
        thumbnailUrl: sql`coalesce(excluded.thumbnail_url, ${artists.thumbnailUrl})`,
        subscriberCount: sql`greatest(excluded.subscriber_count, ${artists.subscriberCount})`,
        uploadsPlaylistId: sql`coalesce(excluded.uploads_playlist_id, ${artists.uploadsPlaylistId})`,
        updatedAt: sql`excluded.updated_at`,
      },
    });
};

export const upsertArtist = async (artist, executor = requireDb()) => {
  await upsertArtists([artist], executor);
};
