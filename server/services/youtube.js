import 'dotenv/config';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../database/database.js';
import { searches, trendingCache as trendingCacheTable } from '../database/schema.js';

const TRENDING_REGION = 'worldwide';
const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;

let memoryTrendingCache = {
  tracks: [],
  lastUpdated: null,
  isFetching: false,
};

const getYouTubeApiKey = () => process.env.YOUTUBE_API_KEY;

const stripChannelSuffix = (name = '') =>
  String(name).replace(/VEVO$/i, '').replace(/ - Topic$/i, '').trim();

const pickThumbnailUrl = (thumbnails) => {
  const candidates = [
    thumbnails?.high?.url,
    thumbnails?.medium?.url,
    thumbnails?.default?.url,
  ];
  for (const raw of candidates) {
    if (!raw || /no_thumbnail\.jpg/i.test(raw)) continue;
    return raw.startsWith('//') ? `https:${raw}` : raw;
  }
  return null;
};

const cleanFallbackTitle = (title = '') => String(title).trim();

// Parse ISO 8601 duration (e.g. PT3M45S, PT59S) into total seconds
const parseDuration = (isoDuration) => {
  if (!isoDuration) return 0;
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/i);
  if (!match) return 0;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  return hours * 3600 + minutes * 60 + seconds;
};

// Check if a video is a YouTube Short (duration <= 60 seconds or has #shorts hashtag)
const isShortVideo = (item) => {
  const durationSeconds = parseDuration(item.contentDetails?.duration);
  if (durationSeconds > 0 && durationSeconds <= 60) {
    return true;
  }
  const title = item.snippet?.title || '';
  const desc = item.snippet?.description || '';
  return /#shorts?\b/i.test(title) || /#shorts?\b/i.test(desc);
};

const isArtistMatch = (queryStr, channelName) => {
  if (!queryStr || !channelName) return false;
  const q = queryStr.toLowerCase().replace(/[^a-z0-9]/g, '');
  const c = stripChannelSuffix(channelName).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!q || !c) return false;
  return c.includes(q) || q.includes(c);
};

export const logSearchQuery = async (query, userId = null) => {
  if (!db || !query) return;
  try {
    await db.insert(searches).values({
      query,
      userId: userId || null,
    });
  } catch (err) {
    console.warn('[Service: youtube.js] Failed to log search query:', err.message);
  }
};

export const getRecentSearches = async (userId, limit = 10) => {
  if (!db || !userId) return [];
  const rows = await db
    .select({
      query: searches.query,
      searchedAt: searches.searchedAt,
    })
    .from(searches)
    .where(eq(searches.userId, userId))
    .orderBy(desc(searches.searchedAt))
    .limit(50);

  const seen = new Set();
  const recent = [];
  for (const row of rows) {
    const clean = String(row.query || '').trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    recent.push({ query: clean, searchedAt: row.searchedAt });
    if (recent.length >= limit) break;
  }
  return recent;
};

export const removeRecentSearch = async (userId, query = '') => {
  if (!db || !userId) return;
  const trimmed = String(query || '').trim();
  if (trimmed) {
    await db
      .delete(searches)
      .where(
        and(
          eq(searches.userId, userId),
          sql`lower(trim(${searches.query})) = lower(${trimmed})`
        )
      );
  } else {
    await db.delete(searches).where(eq(searches.userId, userId));
  }
};

const NEGATIVE_KEYWORDS = [
  'remix',
  'cover',
  'karaoke',
  'live',
  'slowed',
  'reverb',
  'nightcore',
  'reaction',
  '8d',
  'instrumental',
  'sped up',
];

const NEGATIVE_PATTERNS = NEGATIVE_KEYWORDS.map((word) => ({
  word,
  regex: new RegExp(`\\b${word.replace(/\s+/g, '\\s+')}\\b`, 'i'),
}));

const normalizeText = (str = '') =>
  String(str)
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const scoreCandidate = (item, target, options = {}) => {
  let score = 0;
  const rawTitle = String(item?.snippet?.title || '').toLowerCase();
  const cleanTitle = normalizeText(item?.snippet?.title);
  const channel = String(item?.snippet?.channelTitle || '').toLowerCase();
  const cleanChannel = normalizeText(channel);

  const targetTitle = normalizeText(target.title);
  const targetArtist = normalizeText(target.artist);
  const { isChannelSearch = false, artistChannelId = null } = options;

  // 1. Channel Authority
  if (artistChannelId && item?.snippet?.channelId === artistChannelId) {
    score += 45;
  } else if (channel.endsWith('- topic')) {
    score += 40;
  } else if (
    channel.includes('vevo') ||
    (targetArtist && cleanChannel.includes(targetArtist))
  ) {
    score += 30;
  }

  // 2. Title & Artist Match
  if (isChannelSearch) {
    if (targetArtist && (cleanChannel.includes(targetArtist) || cleanTitle.includes(targetArtist))) {
      score += 20;
    }
  } else if (
    targetTitle &&
    targetArtist &&
    cleanTitle === targetTitle &&
    cleanChannel.includes(targetArtist)
  ) {
    score += 35;
  } else {
    if (targetTitle && cleanTitle.includes(targetTitle)) score += 20;
    if (
      targetArtist &&
      (cleanTitle.includes(targetArtist) || cleanChannel.includes(targetArtist))
    ) {
      score += 15;
    }
  }

  // 3. Duration Accuracy (when MusicBrainz length is known)
  const durationSec = parseDuration(item?.contentDetails?.duration);
  if (target.durationMs > 0 && durationSec > 0) {
    const diffSec = Math.abs(durationSec * 1000 - target.durationMs) / 1000;
    if (diffSec <= 5) score += 25;
    else if (diffSec <= 15) score += 10;
    else if (diffSec > 45) score -= 25;
  }

  // 4. Noise Penalty (only if user didn't ask for it)
  const rawQuery = String(target.rawQuery || `${target.title} ${target.artist}`).toLowerCase();
  for (const { word, regex } of NEGATIVE_PATTERNS) {
    if (regex.test(rawTitle) && !rawQuery.includes(word)) {
      score -= 30;
    }
  }

  // 5. Popularity tie-breaker (stronger on channel searches so top song ranks #1)
  const viewCount = parseInt(item?.statistics?.viewCount || '0', 10);
  if (viewCount > 0) {
    score += Math.log10(viewCount + 1) * (isChannelSearch ? 10 : 2);
  }

  return Number(score.toFixed(2));
};

export const searchYouTube = async (query, targetMeta = {}) => {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    const err = new Error('Missing YouTube API key');
    err.status = 503;
    err.code = 'YOUTUBE_UNCONFIGURED';
    throw err;
  }

  const target = {
    title: targetMeta?.title || query,
    artist: targetMeta?.artist || '',
    durationMs: Number(targetMeta?.durationMs) || 0,
    rawQuery: query,
  };
  const artistLookupQuery = target.artist || query;

  const params = new URLSearchParams({
    part: 'snippet',
    q: query,
    type: 'video,channel',
    maxResults: '45',
    key: apiKey,
  });

  const url = `https://www.googleapis.com/youtube/v3/search?${params}`;
  const response = await fetch(url);

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[Service: youtube.js] YouTube API Error:', errorText);
    const err = new Error(`YouTube API responded with status: ${response.status}`);
    err.status = 502;
    err.code = 'YOUTUBE_UPSTREAM_ERROR';
    throw err;
  }

  const data = await response.json();

  const channelItems = (data.items || []).filter(
    (item) => item.id?.kind === 'youtube#channel' || (item.id?.channelId && !item.id?.videoId)
  );
  const videoItems = (data.items || []).filter(
    (item) => item.id?.kind === 'youtube#video' || item.id?.videoId
  );

  const isTopicChannel = (title = '') => /\s-\s*topic$/i.test(String(title).trim());
  const isVevoChannel = (title = '') => /vevo$/i.test(String(title).trim());

  const matchingChannels = channelItems.filter((item) =>
    isArtistMatch(artistLookupQuery, item.snippet?.title)
  );
  const directMatch =
    matchingChannels.find(
      (item) => !isTopicChannel(item.snippet?.title) && !isVevoChannel(item.snippet?.title)
    ) ||
    matchingChannels.find((item) => !isTopicChannel(item.snippet?.title)) ||
    matchingChannels[0] ||
    channelItems[0];

  let candidateChannelId = null;
  if (directMatch && isArtistMatch(artistLookupQuery, directMatch.snippet?.title)) {
    candidateChannelId = directMatch.id?.channelId || directMatch.snippet?.channelId;
  }

  if (!candidateChannelId && videoItems.length > 0) {
    const matchingVideos = videoItems
      .slice(0, 10)
      .filter((v) => isArtistMatch(artistLookupQuery, v.snippet?.channelTitle));
    const preferredVideo =
      matchingVideos.find(
        (v) => !isTopicChannel(v.snippet?.channelTitle) && !isVevoChannel(v.snippet?.channelTitle)
      ) ||
      matchingVideos.find((v) => !isTopicChannel(v.snippet?.channelTitle)) ||
      matchingVideos[0];
    if (preferredVideo) {
      candidateChannelId = preferredVideo.snippet?.channelId;
    }
  }

  let artistChannel = null;
  if (candidateChannelId) {
    try {
      const channelUrl = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&id=${candidateChannelId}&key=${apiKey}`;
      const channelResponse = await fetch(channelUrl);
      if (channelResponse.ok) {
        const channelData = await channelResponse.json();
        const cItem = channelData.items?.[0];
        if (cItem) {
          artistChannel = {
            id: cItem.id,
            name: stripChannelSuffix(cItem.snippet?.title || ''),
            description: cItem.snippet?.description || '',
            customUrl: cItem.snippet?.customUrl || '',
            thumbnailUrl: pickThumbnailUrl(cItem.snippet?.thumbnails),
            subscriberCount: parseInt(cItem.statistics?.subscriberCount || '0', 10),
            videoCount: parseInt(cItem.statistics?.videoCount || '0', 10),
            uploadsPlaylistId: cItem.contentDetails?.relatedPlaylists?.uploads || null,
          };
        }
      }
    } catch (channelErr) {
      console.warn('[Service: youtube.js] Could not fetch channel details:', channelErr.message);
    }
  }

  const normalizedQuery = normalizeText(query);
  const normalizedChannelName = normalizeText(artistChannel?.name || '');
  const normalizedHandle = normalizeText(String(artistChannel?.customUrl || '').replace(/^@/, ''));
  const isChannelSearch = Boolean(
    !targetMeta?.title &&
      artistChannel &&
      normalizedQuery &&
      ((normalizedChannelName && normalizedQuery === normalizedChannelName) ||
        (normalizedHandle && normalizedQuery === normalizedHandle) ||
        (directMatch &&
          isArtistMatch(query, directMatch.snippet?.title) &&
          normalizedChannelName &&
          normalizedChannelName.includes(normalizedQuery)))
  );

  const effectiveTarget = isChannelSearch
    ? { ...target, artist: artistChannel.name }
    : target;

  const videoIds = videoItems.map((item) => item.id?.videoId || item.id).filter(Boolean);
  let tracks = [];
  let statsFetchFailed = false;

  if (videoIds.length > 0) {
    try {
      const videosUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${videoIds.join(',')}&key=${apiKey}`;
      const videosResponse = await fetch(videosUrl);
      if (videosResponse.ok) {
        const videosData = await videosResponse.json();
        const nonShorts = (videosData.items || []).filter((item) => !isShortVideo(item));

        tracks = nonShorts
          .map((item) => ({
            id: item.id,
            title: item.snippet?.title || 'Unknown title',
            artist: stripChannelSuffix(item.snippet?.channelTitle || ''),
            channelId: item.snippet?.channelId || null,
            thumbnailUrl:
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              item.snippet?.thumbnails?.default?.url ||
              null,
            viewCount: parseInt(item.statistics?.viewCount || '0', 10),
            duration: parseDuration(item.contentDetails?.duration),
            relevanceScore: scoreCandidate(item, effectiveTarget, {
              isChannelSearch,
              artistChannelId: artistChannel?.id || null,
            }),
          }))
          .sort((a, b) => b.relevanceScore - a.relevanceScore);

        // Promote the most-viewed track to #1; keep all remaining tracks sequenced by relevanceScore.
        if (tracks.length > 1) {
          let maxIdx = 0;
          for (let i = 1; i < tracks.length; i += 1) {
            if (tracks[i].viewCount > tracks[maxIdx].viewCount) {
              maxIdx = i;
            }
          }
          if (maxIdx > 0 && tracks[maxIdx].viewCount > 0) {
            const [topTrack] = tracks.splice(maxIdx, 1);
            tracks.unshift({ ...topTrack, promotedByViews: true });
          }
        }
      } else {
        statsFetchFailed = true;
      }
    } catch (statsErr) {
      statsFetchFailed = true;
      console.warn(
        '[Service: youtube.js] Could not fetch video statistics, falling back to basic search:',
        statsErr.message
      );
    }
  }

  if (statsFetchFailed && tracks.length === 0 && videoItems.length > 0) {
    tracks = videoItems
      .map((item) => ({
        id: item.id?.videoId || item.id,
        title: cleanFallbackTitle(item.snippet?.title || ''),
        artist: stripChannelSuffix(item.snippet?.channelTitle || ''),
        channelId: item.snippet?.channelId || null,
        thumbnailUrl:
          item.snippet?.thumbnails?.high?.url ||
          item.snippet?.thumbnails?.default?.url ||
          null,
        viewCount: 0,
        duration: 0,
      }))
      .filter((item) => item.id);
  }

  return {
    tracks,
    channel: tracks.length > 0 ? artistChannel : null,
    isChannelSearch: tracks.length > 0 && isChannelSearch,
    notFound: tracks.length === 0,
  };
};

const readDbTrendingCache = async () => {
  if (!db) return null;
  try {
    const rows = await db
      .select()
      .from(trendingCacheTable)
      .where(eq(trendingCacheTable.region, TRENDING_REGION))
      .limit(1);
    const row = rows[0];
    if (!row || !Array.isArray(row.tracksJson)) return null;
    return {
      tracks: row.tracksJson,
      lastUpdated: new Date(row.updatedAt).getTime(),
    };
  } catch (err) {
    console.warn('[Trending Service] Failed reading DB cache:', err.message);
    return null;
  }
};

const writeDbTrendingCache = async (tracks, updatedAtMs) => {
  if (!db) return;
  try {
    const updatedAt = new Date(updatedAtMs);
    await db
      .insert(trendingCacheTable)
      .values({
        region: TRENDING_REGION,
        tracksJson: tracks,
        updatedAt,
      })
      .onConflictDoUpdate({
        target: trendingCacheTable.region,
        set: {
          tracksJson: tracks,
          updatedAt,
        },
      });
  } catch (err) {
    console.warn('[Trending Service] Failed writing DB cache:', err.message);
  }
};

export const fetchTrendingWorldwide = async () => {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    const err = new Error('Missing YouTube API key');
    err.status = 503;
    err.code = 'YOUTUBE_UNCONFIGURED';
    throw err;
  }

  const params = new URLSearchParams({
    part: 'snippet,contentDetails,statistics',
    chart: 'mostPopular',
    videoCategoryId: '10',
    maxResults: '30',
    key: apiKey,
  });

  const url = `https://www.googleapis.com/youtube/v3/videos?${params}`;
  const response = await fetch(url);
  if (!response.ok) {
    const errorText = await response.text();
    console.error('[Trending Service] YouTube API Error:', errorText);
    const err = new Error(`YouTube API responded with status: ${response.status}`);
    err.status = 502;
    err.code = 'YOUTUBE_UPSTREAM_ERROR';
    throw err;
  }

  const data = await response.json();
  const nonShorts = (data.items || []).filter((item) => !isShortVideo(item));

  const tracks = nonShorts.map((item) => ({
    id: item.id,
    title: item.snippet?.title || '',
    artist: stripChannelSuffix(item.snippet?.channelTitle || ''),
    channelId: item.snippet?.channelId || null,
    thumbnailUrl:
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url ||
      item.snippet?.thumbnails?.default?.url,
    viewCount: parseInt(item.statistics?.viewCount || '0', 10),
    duration: parseDuration(item.contentDetails?.duration),
  }));

  const now = Date.now();
  memoryTrendingCache = {
    tracks,
    lastUpdated: now,
    isFetching: false,
  };
  await writeDbTrendingCache(tracks, now);

  console.log(`[Trending Service] Cached ${tracks.length} worldwide trending tracks.`);
  return memoryTrendingCache;
};

export const fetchTrendingIndia = fetchTrendingWorldwide;

export const getTrendingWorldwide = async () => {
  const now = Date.now();
  const memValid =
    memoryTrendingCache.tracks.length > 0 &&
    memoryTrendingCache.lastUpdated &&
    now - memoryTrendingCache.lastUpdated <= EIGHT_HOURS_MS;

  if (memValid) {
    return {
      tracks: memoryTrendingCache.tracks,
      lastUpdated: memoryTrendingCache.lastUpdated,
    };
  }

  const dbCached = await readDbTrendingCache();
  if (dbCached && dbCached.tracks.length > 0) {
    memoryTrendingCache = {
      ...memoryTrendingCache,
      tracks: dbCached.tracks,
      lastUpdated: dbCached.lastUpdated,
    };
    if (now - dbCached.lastUpdated <= EIGHT_HOURS_MS) {
      return dbCached;
    }
  }

  if (memoryTrendingCache.isFetching && memoryTrendingCache.tracks.length > 0) {
    return {
      tracks: memoryTrendingCache.tracks,
      lastUpdated: memoryTrendingCache.lastUpdated,
    };
  }

  memoryTrendingCache.isFetching = true;
  try {
    const updated = await fetchTrendingWorldwide();
    return {
      tracks: updated.tracks,
      lastUpdated: updated.lastUpdated,
    };
  } catch (err) {
    memoryTrendingCache.isFetching = false;
    if (memoryTrendingCache.tracks.length > 0) {
      console.warn('[Trending Service] Refresh failed, returning stale cache:', err.message);
      return {
        tracks: memoryTrendingCache.tracks,
        lastUpdated: memoryTrendingCache.lastUpdated,
      };
    }
    throw err;
  }
};

export const getTrendingIndia = getTrendingWorldwide;
export const getTrending = getTrendingWorldwide;

export const initTrendingScheduler = () => {
  console.log('[Trending Service] Initializing 8-hour worldwide trending scheduler...');

  getTrendingWorldwide().catch((err) => {
    console.error('[Trending Service] Initial trending fetch failed:', err.message);
  });

  setInterval(async () => {
    try {
      await fetchTrendingWorldwide();
    } catch (err) {
      console.error('[Trending Service] Scheduled refresh failed:', err.message);
    }
  }, EIGHT_HOURS_MS);
};

const CHANNEL_CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_CHANNEL_CACHE_ENTRIES = 50;
const channelContentCache = new Map();
const youtubePlaylistCache = new Map();

const setBoundedCache = (cache, key, value) => {
  if (cache.size >= MAX_CHANNEL_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CHANNEL_CACHE_TTL_MS });
};

const getBoundedCache = (cache, key) => {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value;
};

const fetchNormalizedTracksByIds = async (videoIds, apiKey) => {
  if (!videoIds.length) return [];
  const videosUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${videoIds.join(',')}&key=${apiKey}`;
  const response = await fetch(videosUrl);
  if (!response.ok) {
    const errorText = await response.text();
    console.error('[Service: youtube.js] YouTube videos lookup error:', errorText);
    const err = new Error(`YouTube API responded with status: ${response.status}`);
    err.status = 502;
    err.code = 'YOUTUBE_UPSTREAM_ERROR';
    throw err;
  }

  const data = await response.json();
  return (data.items || [])
    .filter((item) => !isShortVideo(item))
    .map((item) => ({
      id: item.id,
      title: item.snippet?.title || 'Unknown title',
      artist: stripChannelSuffix(item.snippet?.channelTitle || ''),
      channelId: item.snippet?.channelId || null,
      thumbnailUrl: pickThumbnailUrl(item.snippet?.thumbnails),
      viewCount: parseInt(item.statistics?.viewCount || '0', 10),
      duration: parseDuration(item.contentDetails?.duration),
    }));
};

const fetchPlaylistVideoIds = async (playlistId, maxResults, apiKey) => {
  const params = new URLSearchParams({
    part: 'snippet,contentDetails',
    playlistId,
    maxResults: String(maxResults),
    key: apiKey,
  });
  const response = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params}`);
  if (!response.ok) {
    if (response.status === 404) return [];
    const errorText = await response.text();
    console.error('[Service: youtube.js] YouTube playlistItems error:', errorText);
    const err = new Error(`YouTube API responded with status: ${response.status}`);
    err.status = 502;
    err.code = 'YOUTUBE_UPSTREAM_ERROR';
    throw err;
  }
  const data = await response.json();
  return Array.from(
    new Set(
      (data.items || [])
        .map((item) => item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)
        .filter(Boolean)
    )
  );
};

export const getChannelContent = async (channelId, providedUploadsId = '') => {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    const err = new Error('Missing YouTube API key');
    err.status = 503;
    err.code = 'YOUTUBE_UNCONFIGURED';
    throw err;
  }

  const cached = getBoundedCache(channelContentCache, channelId);
  if (cached) return cached;

  let uploadsPlaylistId = String(providedUploadsId || '').trim();
  let channel = null;

  if (!uploadsPlaylistId) {
    const chUrl = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&id=${encodeURIComponent(channelId)}&key=${apiKey}`;
    const chRes = await fetch(chUrl);
    if (chRes.ok) {
      const chData = await chRes.json();
      const cItem = chData.items?.[0];
      if (cItem) {
        uploadsPlaylistId = cItem.contentDetails?.relatedPlaylists?.uploads || '';
        channel = {
          id: cItem.id,
          name: stripChannelSuffix(cItem.snippet?.title || ''),
          thumbnailUrl: pickThumbnailUrl(cItem.snippet?.thumbnails),
          subscriberCount: parseInt(cItem.statistics?.subscriberCount || '0', 10),
          videoCount: parseInt(cItem.statistics?.videoCount || '0', 10),
          uploadsPlaylistId: uploadsPlaylistId || null,
        };
      }
    }
  }

  const playlistsParams = new URLSearchParams({
    part: 'snippet,contentDetails',
    channelId,
    maxResults: '25',
    key: apiKey,
  });

  const [playlistsRes, uploadVideoIds] = await Promise.all([
    fetch(`https://www.googleapis.com/youtube/v3/playlists?${playlistsParams}`),
    uploadsPlaylistId ? fetchPlaylistVideoIds(uploadsPlaylistId, 35, apiKey) : Promise.resolve([]),
  ]);

  let playlists = [];
  if (playlistsRes.ok) {
    const pData = await playlistsRes.json();
    playlists = (pData.items || [])
      .map((item) => ({
        id: item.id,
        title: String(item.snippet?.title || '').trim(),
        thumbnailUrl: pickThumbnailUrl(item.snippet?.thumbnails),
        itemCount: Number(item.contentDetails?.itemCount) || 0,
        publishedAt: item.snippet?.publishedAt || null,
      }))
      .filter((pl) => pl.title.length > 0 && pl.itemCount > 0);
  }

  let effectiveVideoIds = uploadVideoIds;
  if (effectiveVideoIds.length === 0) {
    const fallbackSearchParams = new URLSearchParams({
      part: 'snippet',
      channelId,
      type: 'video',
      order: 'viewCount',
      maxResults: '25',
      key: apiKey,
    });
    const fallbackRes = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${fallbackSearchParams}`
    );
    if (fallbackRes.ok) {
      const fallbackData = await fallbackRes.json();
      effectiveVideoIds = (fallbackData.items || [])
        .map((item) => item.id?.videoId)
        .filter(Boolean);
    }
  }

  const rawTracks = await fetchNormalizedTracksByIds(effectiveVideoIds, apiKey);
  const tracks = rawTracks.sort((a, b) => b.viewCount - a.viewCount);

  const result = { channel, playlists, tracks };
  setBoundedCache(channelContentCache, channelId, result);
  return result;
};

export const resolveChannelContent = async ({ videoId = '', name = '' } = {}) => {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    const err = new Error('Missing YouTube API key');
    err.status = 503;
    err.code = 'YOUTUBE_UNCONFIGURED';
    throw err;
  }

  let channelId = null;

  if (videoId) {
    const videoUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(videoId)}&key=${apiKey}`;
    const videoRes = await fetch(videoUrl);
    if (videoRes.ok) {
      const videoData = await videoRes.json();
      channelId = videoData.items?.[0]?.snippet?.channelId || null;
    }
  }

  if (!channelId && name) {
    const params = new URLSearchParams({
      part: 'snippet',
      q: name,
      type: 'channel',
      maxResults: '5',
      key: apiKey,
    });
    const searchRes = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
    if (searchRes.ok) {
      const searchData = await searchRes.json();
      const items = searchData.items || [];
      const isTopic = (title = '') => /\s-\s*topic$/i.test(String(title).trim());
      const matching = items.filter((item) => isArtistMatch(name, item.snippet?.title));
      const picked =
        matching.find((item) => !isTopic(item.snippet?.title)) || matching[0] || items[0];
      channelId = picked?.id?.channelId || picked?.snippet?.channelId || null;
    }
  }

  if (!channelId) {
    const err = new Error('Channel not found');
    err.status = 404;
    err.code = 'CHANNEL_NOT_FOUND';
    throw err;
  }

  return getChannelContent(channelId);
};

export const getYouTubePlaylistTracks = async (playlistId) => {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    const err = new Error('Missing YouTube API key');
    err.status = 503;
    err.code = 'YOUTUBE_UNCONFIGURED';
    throw err;
  }

  const cached = getBoundedCache(youtubePlaylistCache, playlistId);
  if (cached) return cached;

  const videoIds = await fetchPlaylistVideoIds(playlistId, 40, apiKey);
  const tracks = await fetchNormalizedTracksByIds(videoIds, apiKey);
  const result = { tracks };
  setBoundedCache(youtubePlaylistCache, playlistId, result);
  return result;
};
