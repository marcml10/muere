const MUSICBRAINZ_ENDPOINT = 'https://musicbrainz.org/ws/2/recording/';
const USER_AGENT = 'Muer/1.0.0 (https://github.com/marcml10/muere)';
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const MAX_SUGGESTIONS = 10;
const MIN_REQUEST_INTERVAL_MS = 1100;

const suggestionCache = new Map();
let lastRequestAt = 0;
let queueChain = Promise.resolve();

const scheduleMusicBrainzFetch = (fn) => {
  const run = queueChain.then(async () => {
    const waitMs = Math.max(0, MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt));
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    lastRequestAt = Date.now();
    return fn();
  });
  queueChain = run.catch(() => {});
  return run;
};

const formatArtistCredit = (credits = []) =>
  credits
    .map((entry) => `${entry?.name || entry?.artist?.name || ''}${entry?.joinphrase || ''}`)
    .join('')
    .replace(/VEVO$/i, '')
    .replace(/ - Topic$/i, '')
    .trim();

const setCached = (key, suggestions) => {
  if (suggestionCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = suggestionCache.keys().next().value;
    if (oldestKey !== undefined) suggestionCache.delete(oldestKey);
  }
  suggestionCache.set(key, {
    suggestions,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
};

export const suggestRecordings = async (rawQuery) => {
  const q = String(rawQuery || '').trim();
  if (!q) return [];

  const cacheKey = q.toLowerCase();
  const cached = suggestionCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.suggestions;
  }

  const params = new URLSearchParams({
    query: q,
    fmt: 'json',
    limit: '15',
  });

  try {
    const requestOnce = () =>
      scheduleMusicBrainzFetch(() =>
        fetch(`${MUSICBRAINZ_ENDPOINT}?${params}`, {
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(8500),
        })
      );

    let response = await requestOnce();
    if (response.status === 503) {
      response = await requestOnce();
    }

    if (!response.ok) {
      console.warn(`[MusicBrainz] Upstream returned status ${response.status}`);
      return [];
    }

    const data = await response.json();
    const recordings = Array.isArray(data?.recordings) ? data.recordings : [];

    const seen = new Set();
    const suggestions = [];

    for (const rec of recordings) {
      const title = String(rec?.title || '').trim();
      if (!title) continue;
      const artist = formatArtistCredit(rec?.['artist-credit']) || 'Unknown artist';
      const dedupeKey = `${title.toLowerCase()}::${artist.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const durationMs = Number(rec?.length) > 0 ? Math.round(Number(rec.length)) : 0;
      suggestions.push({
        id: rec.id,
        title,
        artist,
        durationMs,
        query: artist !== 'Unknown artist' ? `${title} ${artist}` : title,
      });

      if (suggestions.length >= MAX_SUGGESTIONS) break;
    }

    if (suggestions.length > 0) {
      setCached(cacheKey, suggestions);
    }

    return suggestions;
  } catch (err) {
    console.warn('[MusicBrainz] Suggestion lookup failed:', err.message);
    return [];
  }
};
