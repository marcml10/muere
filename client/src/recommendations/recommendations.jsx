import { useHistory } from '../playback/HistoryContext';

/**
 * Extracts and formats recently played tracks from history data.
 * @param {Array} history - Raw history list from HistoryContext or historyStorage
 * @param {number} limit - Maximum number of tracks to return (default: 12)
 * @returns {Array} List of recently played tracks
 */
export const getRecentlyPlayed = (history, limit = 12) => {
  if (!Array.isArray(history)) return [];

  return history
    .filter((track) => track && track.id && track.title)
    .slice(0, limit);
};

/**
 * Custom React hook to get live recently played tracks directly from HistoryContext pipeline.
 * @param {number} limit - Maximum number of tracks to return
 * @returns {Array} Recently played tracks array
 */
export const useRecentlyPlayed = (limit = 12) => {
  const { history } = useHistory();
  return getRecentlyPlayed(history, limit);
};

/**
 * Recommendation scoring logic based on listening history.
 * @param {Array} history - Listening history
 * @param {Array} candidates - Candidate tracks
 * @returns {Array} Candidates sorted by recommendation score
 */
export const getRecommendations = (history, candidates) => {
  if (!Array.isArray(candidates)) return [];
  const historyList = Array.isArray(history) ? history : [];
  const historyMap = new Map();

  historyList.forEach((item, index) => {
    if (item && item.id) {
      historyMap.set(item.id, {
        recencyRank: index,
        playedAt: item.playedAt,
      });
    }
  });

  return candidates
    .map((track) => {
      const record = historyMap.get(track.id);
      let score = 0;
      if (record) {
        score += Math.max(20 - record.recencyRank, 2);
      } else {
        score += 10;
      }
      return {
        ...track,
        recommendationScore: score,
      };
    })
    .sort((a, b) => b.recommendationScore - a.recommendationScore);
};

/**
 * Builds a personalized Daily Mix combining liked songs, history, and global trending discoveries.
 */
export const buildDailyMix = ({ history = [], likedSongs = [], trendingTracks = [], limit = 25 } = {}) => {
  const seen = new Set();
  const pool = [];

  const pushUnique = (track) => {
    if (!track?.id || seen.has(track.id)) return;
    seen.add(track.id);
    pool.push(track);
  };

  likedSongs.forEach(pushUnique);
  history.forEach(pushUnique);
  trendingTracks.forEach(pushUnique);

  const scored = getRecommendations(history, pool);
  const likedSet = new Set(likedSongs.map((t) => t?.id).filter(Boolean));
  const familiar = scored.filter((t) => likedSet.has(t.id) || history.some((h) => h?.id === t.id));
  const discoveries = scored.filter((t) => !likedSet.has(t.id) && !history.some((h) => h?.id === t.id));

  // Interleave familiar tracks with fresh discoveries for a Spotify-style Daily Mix
  const mixed = [];
  let fIdx = 0;
  let dIdx = 0;
  while (mixed.length < limit && (fIdx < familiar.length || dIdx < discoveries.length)) {
    if (fIdx < familiar.length) mixed.push(familiar[fIdx++]);
    if (mixed.length < limit && dIdx < discoveries.length) mixed.push(discoveries[dIdx++]);
    if (mixed.length < limit && dIdx < discoveries.length) mixed.push(discoveries[dIdx++]);
  }

  const artistNames = [];
  const seenArtists = new Set();
  for (const track of mixed) {
    const artist = String(track?.artist || '').trim();
    if (!artist || artist === 'Unknown artist') continue;
    const key = artist.toLowerCase();
    if (!seenArtists.has(key)) {
      seenArtists.add(key);
      artistNames.push(artist);
    }
    if (artistNames.length >= 3) break;
  }

  const artworks = [];
  const seenArt = new Set();
  for (const track of mixed) {
    if (track?.thumbnailUrl && !seenArt.has(track.thumbnailUrl)) {
      seenArt.add(track.thumbnailUrl);
      artworks.push(track.thumbnailUrl);
    }
    if (artworks.length >= 4) break;
  }

  const isPersonalized = familiar.length > 0;
  const artistsSummary =
    artistNames.length > 0
      ? `${artistNames.join(', ')}${mixed.length > 3 ? ' and more' : ''}`
      : 'Global hits & fresh discoveries';

  return {
    tracks: mixed,
    artworks,
    artistsSummary,
    isPersonalized,
  };
};

/**
 * Ranks tracks by play & completion frequency for an On Repeat / Heavy Rotation list.
 */
export const getOnRepeatTracks = (history = [], likedSongs = [], limit = 15) => {
  const byId = new Map();

  for (let i = 0; i < history.length; i += 1) {
    const item = history[i];
    if (!item?.id) continue;
    const plays = Number(item.plays) || 1;
    const completions = Number(item.completions) || 0;
    const skips = Number(item.skips) || 0;
    const recencyBoost = Math.max(0, 12 - i) * 0.25;
    const score = plays * 3 + completions * 2 - skips + recencyBoost;
    byId.set(item.id, { track: item, score });
  }

  for (const song of likedSongs) {
    if (!song?.id) continue;
    const existing = byId.get(song.id);
    if (existing) {
      existing.score += 2.5;
    } else {
      byId.set(song.id, { track: song, score: 2 });
    }
  }

  return Array.from(byId.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.track);
};

/**
 * Aggregates top artists from likes, listening history, profile favorites, and trending fallback.
 */
export const getTopArtists = (
  { history = [], likedSongs = [], trendingTracks = [], favoriteArtists = [] } = {},
  limit = 4
) => {
  const artistMap = new Map();

  const upsertArtist = (rawName, { weight = 1, channelId = null, trackId = null, thumbnailUrl = null, source = '' }) => {
    const name = String(rawName || '').trim();
    if (!name || name === 'Unknown artist') return;
    const key = name.toLowerCase();
    const existing = artistMap.get(key) || {
      name,
      channelId: null,
      trackId: null,
      thumbnailUrl: null,
      score: 0,
      source: source || 'Listening',
    };
    existing.score += weight;
    if (!existing.channelId && channelId) existing.channelId = channelId;
    if (!existing.trackId && trackId) existing.trackId = trackId;
    if (!existing.thumbnailUrl && thumbnailUrl) existing.thumbnailUrl = thumbnailUrl;
    if (source && existing.score === weight) existing.source = source;
    artistMap.set(key, existing);
  };

  likedSongs.forEach((song) =>
    upsertArtist(song?.artist, {
      weight: 3,
      channelId: song?.channelId,
      trackId: song?.id,
      thumbnailUrl: song?.thumbnailUrl,
      source: 'Liked tracks',
    })
  );

  history.forEach((song, idx) =>
    upsertArtist(song?.artist, {
      weight: Math.max(1, Number(song?.plays) || 1) * (idx < 10 ? 2 : 1),
      channelId: song?.channelId,
      trackId: song?.id,
      thumbnailUrl: song?.thumbnailUrl,
      source: 'Heavy rotation',
    })
  );

  favoriteArtists.forEach((name) =>
    upsertArtist(name, {
      weight: 4,
      source: 'Saved in Profile',
    })
  );

  if (artistMap.size < limit) {
    trendingTracks.forEach((song) =>
      upsertArtist(song?.artist, {
        weight: 0.5,
        channelId: song?.channelId,
        trackId: song?.id,
        thumbnailUrl: song?.thumbnailUrl,
        source: 'Trending artist',
      })
    );
  }

  return Array.from(artistMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
};

export default {
  getRecentlyPlayed,
  useRecentlyPlayed,
  getRecommendations,
  buildDailyMix,
  getOnRepeatTracks,
  getTopArtists,
};
