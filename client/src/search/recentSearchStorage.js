const RECENT_SEARCHES_KEY = 'muer_recent_searches';
const MAX_RECENT_SEARCHES = 10;

const listeners = new Set();

const notifyListeners = (list) => {
  listeners.forEach((listener) => listener(list));
};

const normalizeList = (items) => {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const query = String(typeof item === 'string' ? item : item?.query || '').trim();
    const key = query.toLowerCase();
    if (!query || seen.has(key)) continue;
    seen.add(key);
    out.push({
      query,
      searchedAt: item?.searchedAt || new Date().toISOString(),
    });
    if (out.length >= MAX_RECENT_SEARCHES) break;
  }
  return out;
};

export const readRecentSearches = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
    return Array.isArray(raw) ? normalizeList(raw) : [];
  } catch {
    return [];
  }
};

export const saveRecentSearches = (items) => {
  const normalized = normalizeList(items);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.error('[recentSearchStorage] Failed saving recent searches:', err);
  }
  notifyListeners(normalized);
  return normalized;
};

export const addRecentSearch = (query) => {
  const clean = String(query || '').trim();
  if (!clean) return readRecentSearches();
  const current = readRecentSearches();
  return saveRecentSearches([{ query: clean, searchedAt: new Date().toISOString() }, ...current]);
};

export const removeRecentSearchLocal = (query) => {
  const key = String(query || '').trim().toLowerCase();
  const current = readRecentSearches();
  return saveRecentSearches(current.filter((item) => item.query.toLowerCase() !== key));
};

export const clearRecentSearchesLocal = () => saveRecentSearches([]);

export const mergeRecentSearches = (serverItems = []) => {
  const local = readRecentSearches();
  const combined = [...(Array.isArray(serverItems) ? serverItems : []), ...local].sort(
    (a, b) => new Date(b.searchedAt || 0).getTime() - new Date(a.searchedAt || 0).getTime()
  );
  return saveRecentSearches(combined);
};

export const subscribeRecentSearches = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
