import { asc, desc, eq, inArray } from 'drizzle-orm';
import {
  artists,
  likedArtists,
  likedSongs,
  listeningHistory,
  playlistTracks,
  playlists,
  tracks,
} from '../database/schema.js';
import { requireDb } from '../database/database.js';

const formatTrackColumns = {
  id: tracks.id,
  title: tracks.title,
  artist: tracks.artist,
  thumbnailUrl: tracks.thumbnailUrl,
  duration: tracks.duration,
  viewCount: tracks.viewCount,
};

export const getUserLikes = async (userId, executor = requireDb()) => {
  const rows = await executor
    .select({
      ...formatTrackColumns,
      likedAt: likedSongs.likedAt,
    })
    .from(likedSongs)
    .innerJoin(tracks, eq(likedSongs.trackId, tracks.id))
    .where(eq(likedSongs.userId, userId))
    .orderBy(desc(likedSongs.likedAt));

  return rows;
};

export const getUserLikedArtists = async (userId, executor = requireDb()) => {
  const rows = await executor
    .select({
      id: artists.id,
      name: artists.name,
      thumbnailUrl: artists.thumbnailUrl,
      subscriberCount: artists.subscriberCount,
      uploadsPlaylistId: artists.uploadsPlaylistId,
      likedAt: likedArtists.likedAt,
    })
    .from(likedArtists)
    .innerJoin(artists, eq(likedArtists.artistId, artists.id))
    .where(eq(likedArtists.userId, userId))
    .orderBy(desc(likedArtists.likedAt));

  return rows;
};

export const getUserPlaylists = async (userId, executor = requireDb()) => {
  const userPlaylists = await executor
    .select()
    .from(playlists)
    .where(eq(playlists.userId, userId))
    .orderBy(desc(playlists.createdAt));

  if (userPlaylists.length === 0) return [];

  const playlistIds = userPlaylists.map((p) => p.id);
  const trackRows = await executor
    .select({
      playlistId: playlistTracks.playlistId,
      position: playlistTracks.position,
      addedAt: playlistTracks.addedAt,
      ...formatTrackColumns,
    })
    .from(playlistTracks)
    .innerJoin(tracks, eq(playlistTracks.trackId, tracks.id))
    .where(inArray(playlistTracks.playlistId, playlistIds))
    .orderBy(asc(playlistTracks.position), asc(playlistTracks.addedAt));

  const tracksByPlaylist = new Map();
  for (const row of trackRows) {
    const list = tracksByPlaylist.get(row.playlistId) || [];
    list.push({
      id: row.id,
      title: row.title,
      artist: row.artist,
      thumbnailUrl: row.thumbnailUrl,
      duration: row.duration,
      viewCount: row.viewCount,
    });
    tracksByPlaylist.set(row.playlistId, list);
  }

  return userPlaylists.map((folder) => ({
    id: folder.id,
    name: folder.name,
    createdAt: folder.createdAt,
    updatedAt: folder.updatedAt,
    songs: tracksByPlaylist.get(folder.id) || [],
  }));
};

export const getUserHistory = async (userId, limit = 50, executor = requireDb()) => {
  const rows = await executor
    .select({
      ...formatTrackColumns,
      plays: listeningHistory.plays,
      skips: listeningHistory.skips,
      completions: listeningHistory.completions,
      playedAt: listeningHistory.lastPlayed,
    })
    .from(listeningHistory)
    .innerJoin(tracks, eq(listeningHistory.trackId, tracks.id))
    .where(eq(listeningHistory.userId, userId))
    .orderBy(desc(listeningHistory.lastPlayed))
    .limit(limit);

  return rows;
};
