import { sql } from 'drizzle-orm';
import { tracks } from '../database/schema.js';
import { requireDb } from '../database/database.js';

const normalizeTrackRow = (track) => ({
  id: String(track.id),
  title: track.title || 'Unknown title',
  artist: track.artist || 'Unknown artist',
  thumbnailUrl: track.thumbnailUrl ?? null,
  duration: Number.isFinite(Number(track.duration)) ? Math.max(0, Math.floor(Number(track.duration))) : 0,
  viewCount: Number.isFinite(Number(track.viewCount)) ? Math.max(0, Math.floor(Number(track.viewCount))) : 0,
  updatedAt: new Date(),
});

export const upsertTracks = async (trackList, executor = requireDb()) => {
  const uniqueById = new Map();
  for (const item of trackList) {
    if (item?.id) {
      uniqueById.set(String(item.id), normalizeTrackRow(item));
    }
  }
  const rows = Array.from(uniqueById.values());
  if (rows.length === 0) return;

  await executor
    .insert(tracks)
    .values(rows)
    .onConflictDoUpdate({
      target: tracks.id,
      set: {
        title: sql`excluded.title`,
        artist: sql`excluded.artist`,
        thumbnailUrl: sql`coalesce(excluded.thumbnail_url, ${tracks.thumbnailUrl})`,
        duration: sql`case when excluded.duration > 0 then excluded.duration else ${tracks.duration} end`,
        viewCount: sql`greatest(excluded.view_count, ${tracks.viewCount})`,
        updatedAt: sql`excluded.updated_at`,
      },
    });
};

export const upsertTrack = async (track, executor = requireDb()) => {
  await upsertTracks([track], executor);
};
