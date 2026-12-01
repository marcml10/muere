import { useEffect, useMemo, useRef, useState } from 'react';
import { filterAndSortByViews } from './resultFilter';
import { API_BASE_URL, apiFetch, getAuthHeaders } from '../lib/api';
import { useAuth } from '../playback/AuthContext';
import {
  addRecentSearch,
  clearRecentSearchesLocal,
  mergeRecentSearches,
  readRecentSearches,
  removeRecentSearchLocal,
  subscribeRecentSearches,
} from './recentSearchStorage';

const SUGGEST_DEBOUNCE_MS = 300;
const MIN_SUGGEST_CHARS = 2;
const MAX_TOTAL_SUGGESTIONS = 10;

const SearchBar = ({
  query: controlledQuery,
  onQueryChange,
  onSearchResults,
  onLoadingChange,
  onSearchSubmit,
}) => {
  const { isAuthenticated, user } = useAuth();
  const [internalQuery, setInternalQuery] = useState(() => {
    try {
      return localStorage.getItem('muer_last_search_query') || '';
    } catch {
      return '';
    }
  });
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState(readRecentSearches);
  const [mbSuggestions, setMbSuggestions] = useState([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const suggestAbortRef = useRef(null);
  const shouldSuggestRef = useRef(false);

  const searchQuery = controlledQuery !== undefined ? controlledQuery : internalQuery;
  const setSearchQuery = (value) => {
    if (onQueryChange) {
      onQueryChange(value);
    } else {
      setInternalQuery(value);
    }
  };

  useEffect(() => subscribeRecentSearches(setRecentSearches), []);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return undefined;
    let active = true;
    apiFetch('/api/recent-searches')
      .then((data) => {
        if (!active || !Array.isArray(data?.searches)) return;
        mergeRecentSearches(data.searches);
      })
      .catch((err) => {
        console.warn('[SearchBar] Failed loading recent searches:', err.message);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.id]);

  const cancelPendingSuggest = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (suggestAbortRef.current) {
      suggestAbortRef.current.abort();
      suggestAbortRef.current = null;
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!shouldSuggestRef.current) return undefined;

    const trimmed = searchQuery.trim();
    cancelPendingSuggest();

    if (trimmed.length < MIN_SUGGEST_CHARS) {
      return undefined;
    }

    debounceTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      suggestAbortRef.current = controller;
      setIsSuggesting(true);

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/suggest?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!response.ok) {
          throw new Error(`Suggest failed: ${response.status}`);
        }
        const data = await response.json();
        const items = Array.isArray(data?.suggestions)
          ? data.suggestions.slice(0, MAX_TOTAL_SUGGESTIONS)
          : [];
        setMbSuggestions(items);
        setIsDropdownOpen(true);
        setActiveIndex(-1);
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.warn('[SearchBar] MusicBrainz suggestion fetch error:', err.message);
          setMbSuggestions([]);
        }
      } finally {
        if (suggestAbortRef.current === controller) {
          setIsSuggesting(false);
        }
      }
    }, SUGGEST_DEBOUNCE_MS);

    return () => {
      cancelPendingSuggest();
    };
  }, [searchQuery]);

  const combinedSuggestions = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    const matchingRecent = (
      trimmed.length < MIN_SUGGEST_CHARS
        ? recentSearches
        : recentSearches.filter((item) => item.query.toLowerCase().includes(trimmed))
    )
      .slice(0, MAX_TOTAL_SUGGESTIONS)
      .map((item) => ({
        id: `recent-${item.query.toLowerCase()}`,
        title: item.query,
        artist: 'Recent search',
        query: item.query,
        source: 'recent',
      }));

    if (trimmed.length < MIN_SUGGEST_CHARS) {
      return matchingRecent;
    }

    const seenKeys = new Set(matchingRecent.map((item) => item.query.toLowerCase()));
    const combined = [...matchingRecent];

    for (const item of mbSuggestions) {
      const displayKey = (
        item.artist && item.artist !== 'Unknown artist'
          ? `${item.title} - ${item.artist}`
          : item.title
      ).toLowerCase();
      const rawKey = String(item.query || item.title || '').toLowerCase();
      if (seenKeys.has(displayKey) || seenKeys.has(rawKey)) continue;
      seenKeys.add(displayKey);
      combined.push({ ...item, source: 'musicbrainz' });
      if (combined.length >= MAX_TOTAL_SUGGESTIONS) break;
    }

    return combined;
  }, [searchQuery, recentSearches, mbSuggestions]);

  const executeYouTubeSearch = async (searchPayload) => {
    const meta =
      typeof searchPayload === 'object' && searchPayload !== null
        ? searchPayload
        : { query: searchPayload };
    const trimmed = String(meta.query || '').trim();
    if (!trimmed) return;

    const displayLabel =
      meta.title && meta.artist && meta.artist !== 'Unknown artist'
        ? `${meta.title} - ${meta.artist}`
        : trimmed;
    addRecentSearch(displayLabel);

    shouldSuggestRef.current = false;
    cancelPendingSuggest();
    setIsDropdownOpen(false);
    setActiveIndex(-1);
    setIsSuggesting(false);

    if (onSearchSubmit) {
      await onSearchSubmit(meta);
      return;
    }

    try {
      localStorage.setItem('muer_last_search_query', displayLabel);
    } catch (error) {
      console.error('Failed to save search query:', error);
    }

    const params = new URLSearchParams({ q: trimmed });
    if (meta.title) params.set('title', meta.title);
    if (meta.artist && meta.artist !== 'Unknown artist') params.set('artist', meta.artist);
    if (meta.durationMs > 0) params.set('durationMs', String(meta.durationMs));

    try {
      setLoading(true);
      if (onLoadingChange) onLoadingChange(true);
      const response = await fetch(`${API_BASE_URL}/api/search?${params}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
      });

      if (response.status === 404) {
        if (onSearchResults) {
          onSearchResults({ tracks: [], channel: null, isChannelSearch: false });
        }
        return;
      }

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const rawData = await response.json();
      const filteredData = filterAndSortByViews(rawData, trimmed);

      if (onSearchResults) {
        onSearchResults(filteredData);
      }
    } catch (error) {
      console.error('Error fetching search results:', error);
    } finally {
      setLoading(false);
      if (onLoadingChange) onLoadingChange(false);
    }
  };

  const handleSelectSuggestion = (item) => {
    if (item.source === 'recent') {
      shouldSuggestRef.current = false;
      setSearchQuery(item.query);
      setMbSuggestions([]);
      void executeYouTubeSearch({ query: item.query });
      return;
    }

    const displayValue =
      item.artist && item.artist !== 'Unknown artist'
        ? `${item.title} - ${item.artist}`
        : item.title;
    shouldSuggestRef.current = false;
    setSearchQuery(displayValue);
    setMbSuggestions([]);
    void executeYouTubeSearch({
      query: item.query || displayValue,
      title: item.title,
      artist: item.artist,
      durationMs: item.durationMs || 0,
    });
  };

  const handleRemoveRecent = (e, queryToRemove) => {
    e.stopPropagation();
    removeRecentSearchLocal(queryToRemove);
    if (isAuthenticated) {
      apiFetch(`/api/recent-searches?q=${encodeURIComponent(queryToRemove)}`, {
        method: 'DELETE',
      }).catch((err) => console.warn('[SearchBar] Failed deleting recent search:', err.message));
    }
  };

  const handleClearAllRecent = () => {
    clearRecentSearchesLocal();
    if (isAuthenticated) {
      apiFetch('/api/recent-searches', { method: 'DELETE' }).catch((err) =>
        console.warn('[SearchBar] Failed clearing recent searches:', err.message)
      );
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isDropdownOpen && activeIndex >= 0 && combinedSuggestions[activeIndex]) {
      handleSelectSuggestion(combinedSuggestions[activeIndex]);
      return;
    }
    void executeYouTubeSearch(searchQuery);
  };

  const clearSearch = () => {
    shouldSuggestRef.current = false;
    cancelPendingSuggest();
    setSearchQuery('');
    setMbSuggestions([]);
    setActiveIndex(-1);
    setIsSuggesting(false);
    try {
      localStorage.removeItem('muer_last_search_query');
      localStorage.removeItem('muer_last_search_results');
    } catch (error) {
      console.error('Failed to clear saved search:', error);
    }
    setLoading(false);
    if (onLoadingChange) onLoadingChange(false);
    if (onSearchResults) {
      onSearchResults(null);
    }
  };

  const handleInputChange = (e) => {
    const nextValue = e.target.value;
    shouldSuggestRef.current = true;
    setSearchQuery(nextValue);
    setIsDropdownOpen(true);
    if (nextValue.trim().length < MIN_SUGGEST_CHARS) {
      setMbSuggestions([]);
      setIsSuggesting(false);
      setActiveIndex(-1);
    }
  };

  const handleKeyDown = (e) => {
    if (!isDropdownOpen || combinedSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % combinedSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? combinedSuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false);
      setActiveIndex(-1);
    }
  };

  const showRecentHeader =
    searchQuery.trim().length < MIN_SUGGEST_CHARS && combinedSuggestions.length > 0;
  const shouldRenderDropdown = isDropdownOpen && combinedSuggestions.length > 0;

  return (
    <div ref={containerRef} className="relative w-full">
      <form className="relative mb-0 w-full" onSubmit={handleSubmit}>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[15px] text-[#b3b3b3]"
        >
          <i className="bi bi-search" />
        </span>
        <input
          type="text"
          role="combobox"
          aria-label="Search songs and artists"
          aria-expanded={shouldRenderDropdown}
          aria-autocomplete="list"
          aria-controls="musicbrainz-suggestions"
          placeholder="What do you want to listen to?"
          value={searchQuery}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (combinedSuggestions.length > 0) setIsDropdownOpen(true);
          }}
          className={`w-full rounded-full border border-white/10 bg-[#242424] py-2.5 pl-11 text-[14px] font-medium text-white placeholder-[#727272] transition-colors outline-none focus:border-white/50 focus:bg-[#2a2a2a] ${
            searchQuery || loading || isSuggesting ? 'pr-11' : 'pr-5'
          }`}
        />
        {loading || isSuggesting ? (
          <span
            aria-label="Searching"
            className="pointer-events-none absolute top-1/2 right-4 flex -translate-y-1/2 items-center justify-center"
          >
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-[#1db954]" />
          </span>
        ) : (
          searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={clearSearch}
              className="absolute top-1/2 right-3.5 flex -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-1 text-[15px] text-[#b3b3b3] transition-colors hover:text-white"
            >
              <i className="bi bi-x-circle-fill" aria-hidden="true" />
            </button>
          )
        )}
      </form>

      {shouldRenderDropdown && (
        <div className="absolute top-[calc(100%+8px)] right-0 left-0 z-80 overflow-hidden rounded-xl border border-white/10 bg-[#282828] p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.75)]">
          {showRecentHeader && (
            <div className="flex items-center justify-between px-3 pt-1 pb-1.5">
              <span className="text-[11px] font-bold tracking-wider text-[#b3b3b3] uppercase">
                Recent searches
              </span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleClearAllRecent}
                className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold text-[#b3b3b3] hover:text-white"
              >
                Clear
              </button>
            </div>
          )}

          <ul
            id="musicbrainz-suggestions"
            role="listbox"
            aria-label="Song suggestions"
            className="m-0 max-h-[380px] list-none overflow-y-auto p-0"
          >
            {combinedSuggestions.map((item, idx) => {
              const isHighlighted = idx === activeIndex;
              const isRecent = item.source === 'recent';
              return (
                <li
                  key={item.id || `${item.title}-${idx}`}
                  role="option"
                  aria-selected={isHighlighted}
                  className="flex items-center gap-1"
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelectSuggestion(item)}
                    className={`flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg border-0 px-3 py-2 text-left transition-colors ${
                      isHighlighted ? 'bg-white/15' : 'bg-transparent hover:bg-white/10'
                    }`}
                  >
                    <i
                      className={`bi ${
                        isRecent
                          ? 'bi-clock-history text-[#b3b3b3]'
                          : 'bi-music-note-beamed text-[#1db954]'
                      } shrink-0 text-[14px]`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-white">
                        {item.title}
                      </span>
                      <span className="block truncate text-[12px] text-[#b3b3b3]">
                        {item.artist}
                      </span>
                    </span>
                    {!isRecent && (
                      <i
                        className="bi bi-arrow-up-left shrink-0 text-[12px] text-[#727272]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                  {isRecent && (
                    <button
                      type="button"
                      aria-label={`Remove ${item.title} from recent searches`}
                      title="Remove"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={(e) => handleRemoveRecent(e, item.query)}
                      className="mr-1 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[14px] text-[#b3b3b3] transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <i className="bi bi-x" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default SearchBar;
