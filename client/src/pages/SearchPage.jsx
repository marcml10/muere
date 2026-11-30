import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueue } from '../playback/QueueContext';
import { useLiked } from '../playback/LikedContext';
import { usePlayback } from '../playback/playBack';
import { usePlaylists } from '../playback/PlaylistsContext';
import SearchBar from '../search/SearchBar';
import { addRecentSearch } from '../search/recentSearchStorage';
import {
  filterAndSortByViews,
  formatViewCount,
  formatDuration,
  formatSubscriberCount,
} from '../search/resultFilter';
import { API_BASE_URL } from '../lib/api';
import ArtistChannelPanel from '../components/ArtistChannelPanel';
import PageBackButton from '../components/PageBackButton';
import TrackActionMenu from '../components/TrackActionMenu';
import ChannelLink from '../components/ChannelLink';

const optimizeCloudinaryUrl = (url) =>
  url ? url.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_fill,w_640,h_400/') : null;

const BROWSE_CATEGORIES = [
  { name: 'Pop', query: 'pop hits music', color: '#3f3f46', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062515/pop.jpg' },
  { name: 'Hip-Hop', query: 'hip hop music', color: '#27272a', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062506/hip-hop.jpg' },
  { name: 'Rock', query: 'rock music', color: '#18181b', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062522/rock.jpg' },
  { name: 'Metal', query: 'heavy metal music', color: '#27272a', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062471/metal.jpg' },
  { name: 'Blues', query: 'blues music', color: '#52525b', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062470/blues.jpg' },
  { name: 'R&B', query: 'r&b soul music', color: '#3f3f46', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062521/R_B.jpg' },
  { name: 'Jazz', query: 'jazz music', color: '#52525b', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062511/jazz.jpg' },
  { name: 'Electronic', query: 'electronic music', color: '#3f3f46', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062512/electronic.jpg' },
  { name: 'Dance', query: 'dance edm music', color: '#27272a', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062505/dance.jpg' },
  { name: 'Classical', query: 'classical music', color: '#52525b', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062516/classical.jpg' },
  { name: 'Country', query: 'country music', color: '#686870', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062511/country.jpg' },
  { name: 'Latin', query: 'latin music', color: '#3f3f46', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062512/latin.jpg' },
  { name: 'K-Pop', query: 'k-pop music', color: '#52525b', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062515/k-pop.jpg' },
  { name: 'Acoustic', query: 'acoustic songs', color: '#686870', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062496/acoustic.jpg' },
  { name: 'Chill', query: 'chill music', color: '#52525b', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062503/chill.jpg' },
  { name: 'Alternative', query: 'alternative indie music', color: '#3f3f46', image: null },
  { name: 'Focus', query: 'lofi focus music', color: '#27272a', image: null },
  { name: 'Decades', query: '80s 90s hits music', color: '#52525b', image: null },
  { name: 'Fitness', query: 'workout music', color: '#18181b', image: null },
  { name: 'Spatial Audio', query: 'spatial audio music', color: '#3f3f46', image: null },
];

const SearchPage = ({
  selectedArtist: controlledArtist,
  artistTab,
  selectedArtistPlaylist,
  onSelectArtist,
  onBackFromArtist,
  onChangeArtistTab,
  onSelectArtistPlaylist,
  onBackFromArtistPlaylist,
  onOpenChannel,
  initialSearch,
  onConsumeInitialSearch,
  onBack,
  canGoBack = true,
} = {}) => {
  const { addToQueue, toggleSongInQueue, isQueued } = useQueue();
  const { isLiked, toggleLike } = useLiked();
  const { startSleepTimer } = usePlayback();
  const [savedSearch] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('muer_last_search_results') || 'null');
      return saved && Array.isArray(saved.tracks)
        ? { ...saved, tracks: saved.tracks.filter((item) => item && item.id) }
        : null;
    } catch {
      return null;
    }
  });
  const [searchQuery, setSearchQuery] = useState(() => {
    try {
      return localStorage.getItem('muer_last_search_query') || '';
    } catch {
      return '';
    }
  });
  const [searchResults, setSearchResults] = useState(() => savedSearch?.tracks || null);
  const [artistChannel, setArtistChannel] = useState(() => savedSearch?.channel || null);
  const [isChannelSearch, setIsChannelSearch] = useState(() => Boolean(savedSearch?.isChannelSearch));
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [internalArtist, setInternalArtist] = useState(null);
  const selectedArtist = controlledArtist !== undefined ? controlledArtist : internalArtist;
  const setSelectedArtist = onSelectArtist || setInternalArtist;
  const openChannel =
    onOpenChannel ||
    ((target) =>
      setSelectedArtist({
        id: target.channelId || null,
        name: target.name,
        trackId: target.trackId || null,
      }));
  const [failedImageKeys, setFailedImageKeys] = useState({});
  const [openMenuId, setOpenMenuId] = useState(null);
  const [songInfo, setSongInfo] = useState(null);
  const { folders: playlistFolders, addSongToFolder } = usePlaylists();

  useEffect(() => {
    const handleDocumentClick = () => setOpenMenuId(null);
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
        setSongInfo(null);
      }
    };
    document.addEventListener('click', handleDocumentClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleDocumentClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const addSongToPlaylist = (folderId, song) => {
    addSongToFolder(folderId, song);
    setOpenMenuId(null);
  };

  const handleSearchResults = useCallback((data) => {
    setSearchError(null);
    setSelectedArtist(null);
    if (!data) {
      setSearchResults(null);
      setArtistChannel(null);
      setIsChannelSearch(false);
      try {
        localStorage.removeItem('muer_last_search_results');
      } catch (error) {
        console.error('Failed to clear saved search results:', error);
      }
      return;
    }
    if (Array.isArray(data)) {
      const cleanTracks = data.filter((item) => item && item.id);
      setSearchResults(cleanTracks);
      setArtistChannel(null);
      setIsChannelSearch(false);
      try {
        localStorage.setItem(
          'muer_last_search_results',
          JSON.stringify({ tracks: cleanTracks, channel: null, isChannelSearch: false })
        );
      } catch (error) {
        console.error('Failed to save search results:', error);
      }
    } else if (typeof data === 'object') {
      const rawTracks = Array.isArray(data.tracks)
        ? data.tracks
        : Array.isArray(data.results)
          ? data.results
          : [];
      const tracks = rawTracks.filter((item) => item && item.id);
      const channelSearch = Boolean(data.isChannelSearch);
      setSearchResults(tracks);
      setArtistChannel(data.channel || null);
      setIsChannelSearch(channelSearch);
      try {
        localStorage.setItem(
          'muer_last_search_results',
          JSON.stringify({ tracks, channel: data.channel || null, isChannelSearch: channelSearch })
        );
      } catch (error) {
        console.error('Failed to save search results:', error);
      }
    }
  }, [setSelectedArtist]);

  const clearToCategories = useCallback(() => {
    setSearchQuery('');
    setSearchError(null);
    handleSearchResults(null);
    try {
      localStorage.removeItem('muer_last_search_query');
    } catch (error) {
      console.error('Failed to clear search query:', error);
    }
  }, [handleSearchResults]);

  const runSearch = useCallback(
    async (searchInput) => {
      const meta =
        typeof searchInput === 'object' && searchInput !== null
          ? searchInput
          : { query: searchInput };
      const trimmed = String(meta.query || '').trim();
      if (!trimmed) return;

      const displayQuery =
        meta.title && meta.artist && meta.artist !== 'Unknown artist'
          ? `${meta.title} - ${meta.artist}`
          : trimmed;
      addRecentSearch(displayQuery);
      setSearchQuery(displayQuery);
      setSearchError(null);
      try {
        localStorage.setItem('muer_last_search_query', displayQuery);
      } catch (error) {
        console.error('Failed to save search query:', error);
      }

      const params = new URLSearchParams({ q: trimmed });
      if (meta.title) params.set('title', meta.title);
      if (meta.artist && meta.artist !== 'Unknown artist') params.set('artist', meta.artist);
      if (meta.durationMs > 0) params.set('durationMs', String(meta.durationMs));

      try {
        setIsLoading(true);
        const response = await fetch(`${API_BASE_URL}/api/search?${params}`, {
          credentials: 'include',
        });
        if (response.status === 404) {
          handleSearchResults({ tracks: [], channel: null, isChannelSearch: false });
          return;
        }
        if (!response.ok) {
          throw new Error(`Search failed (${response.status})`);
        }
        const rawData = await response.json();
        const filteredData = filterAndSortByViews(rawData, trimmed);
        handleSearchResults(filteredData);
      } catch (error) {
        console.error('Error fetching search results:', error);
        setSearchError(error.message || 'Failed to perform search');
        handleSearchResults({ tracks: [], channel: null, isChannelSearch: false });
      } finally {
        setIsLoading(false);
      }
    },
    [handleSearchResults]
  );

  const consumedSearchIdRef = useRef(null);

  useEffect(() => {
    if (!initialSearch?.id || !initialSearch?.query) return;
    if (consumedSearchIdRef.current === initialSearch.id) return;
    consumedSearchIdRef.current = initialSearch.id;
    Promise.resolve().then(() => {
      runSearch(initialSearch.query);
      onConsumeInitialSearch?.();
    });
  }, [initialSearch, onConsumeInitialSearch, runSearch]);

  const handleActivate = (index) => (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      addToQueue(searchResults, index);
    }
  };

  return (
    <main className="main-content">
      <header className="header mb-10 flex w-full items-center gap-3">
        <PageBackButton onBack={onBack} disabled={!canGoBack} compact />
        <div className="mx-auto w-full max-w-[720px] flex-1 transition-[max-width] duration-300">
          <SearchBar
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onSearchResults={handleSearchResults}
            onLoadingChange={setIsLoading}
            onSearchSubmit={runSearch}
          />
        </div>
        <div className="hidden w-10 shrink-0 sm:block" aria-hidden="true" />
      </header>

      <section className="top-picks">
        {isLoading ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-[18px]">
            <div className="h-[42px] w-[42px] animate-spin rounded-full border-[3px] border-zinc-900/15 border-t-zinc-900" />
            <span className="text-[15px] tracking-[0.2px] text-am-text-secondary">Searching...</span>
          </div>
        ) : (
          <>
            {!searchResults && !selectedArtist && (
              <h2 className="mb-[30px] text-left">Browse Categories</h2>
            )}

            {selectedArtist && (!searchResults || searchResults.length === 0) ? (
              <ArtistChannelPanel
                artistChannel={selectedArtist}
                activeTab={artistTab}
                selectedPlaylistMeta={selectedArtistPlaylist}
                onChangeTab={onChangeArtistTab}
                onSelectPlaylist={onSelectArtistPlaylist}
                onBackFromPlaylist={onBackFromArtistPlaylist}
                onBack={onBackFromArtist || (() => setSelectedArtist(null))}
                onShowInfo={setSongInfo}
                onOpenChannel={openChannel}
              />
            ) : searchResults && searchResults.length === 0 ? (
              <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-am-border bg-am-surface/80 px-6 py-12 text-center">
                <i className="bi bi-search mb-3 text-[34px] text-am-text-secondary" aria-hidden="true" />
                <h2 className="m-0 mb-1.5 border-b-0 pb-0 text-[20px] font-semibold text-am-text">
                  {searchError ? 'Search unavailable' : 'No results found'}
                </h2>
                <p className="m-0 mb-5 max-w-md text-[14px] text-am-text-secondary">
                  {searchError
                    ? searchError
                    : `No matching songs were found${searchQuery ? ` for "${searchQuery}"` : ''}.`}
                </p>
                <button
                  type="button"
                  onClick={clearToCategories}
                  className="cursor-pointer rounded-full border-0 bg-am-accent px-5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Browse categories
                </button>
              </div>
            ) : (
            <div className={searchResults ? '' : 'category-grid'}>
              {searchResults && searchResults.length > 0 ? (
                <div className="spotify-search-layout grid w-full grid-cols-[minmax(320px,380px)_minmax(0,1fr)] items-start gap-8">
                  {/* Left Column: Artist first for channel searches, otherwise Top Song first */}
                  <div className="sticky top-5 flex w-full min-w-0 flex-col gap-6">
                    {(() => {
                      const topSongCard = (
                        <div key="top-song">
                          <h2 className="mb-4 border-b-0 pb-0 text-left text-[22px] font-bold text-am-text">
                            {isChannelSearch && artistChannel ? 'Top song' : 'Top result'}
                          </h2>
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => addToQueue(searchResults, 0)}
                            onKeyDown={handleActivate(0)}
                            className="group relative cursor-pointer rounded-xl border border-am-border bg-am-surface p-5 shadow-xs transition-colors duration-200 hover:bg-am-surface-elevated"
                          >
                            <img
                              src={searchResults[0].thumbnailUrl}
                              alt={searchResults[0].title}
                              referrerPolicy="no-referrer"
                              className="mb-5 h-[92px] w-[164px] rounded-md object-cover shadow-[0_6px_18px_rgba(24,24,27,0.12)]"
                            />
                            <h3 className="m-0 mb-2 truncate text-left text-[32px] font-normal tracking-[-0.5px] text-am-text">
                              {searchResults[0].title}
                            </h3>
                            <div className="flex flex-col items-start gap-1 pr-14 text-left text-[14px] text-am-text-secondary">
                              <ChannelLink
                                name={searchResults[0].artist}
                                channelId={searchResults[0].channelId}
                                trackId={searchResults[0].id}
                                onOpenChannel={openChannel}
                                className="font-medium text-am-text/80"
                              />
                              {searchResults[0].viewCount > 0 && (
                                <span className="tabular-nums">
                                  {formatViewCount(searchResults[0].viewCount)}
                                </span>
                              )}
                              {searchResults[0].duration > 0 && (
                                <span className="tabular-nums">
                                  {formatDuration(searchResults[0].duration)}
                                </span>
                              )}
                            </div>

                            <div
                              aria-hidden="true"
                              className="top-result-play absolute right-5 bottom-5 flex h-12 w-12 translate-y-2 items-center justify-center rounded-full bg-am-accent text-[20px] text-white opacity-0 shadow-[0_8px_16px_rgba(24,24,27,0.2)] transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
                            >
                              <i className="bi bi-play-fill ml-0.5 text-white" />
                            </div>
                          </div>
                        </div>
                      );

                      const isArtistSelected = Boolean(
                        selectedArtist && selectedArtist.id === artistChannel?.id
                      );

                      const artistCard = artistChannel ? (
                        <div key="artist-channel">
                          <h2 className="mb-4 border-b-0 pb-0 text-left text-[22px] font-bold text-am-text">
                            {isChannelSearch ? 'Top result' : 'Artists'}
                          </h2>
                          <div
                            role="button"
                            tabIndex={0}
                            aria-pressed={isArtistSelected}
                            onClick={() =>
                              isArtistSelected
                                ? (onBackFromArtist ? onBackFromArtist() : setSelectedArtist(null))
                                : setSelectedArtist(artistChannel)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                if (isArtistSelected) {
                                  if (onBackFromArtist) {
                                    onBackFromArtist();
                                  } else {
                                    setSelectedArtist(null);
                                  }
                                } else {
                                  setSelectedArtist(artistChannel);
                                }
                              }
                            }}
                            className={`group relative flex cursor-pointer flex-col items-start rounded-xl border bg-am-surface p-5 shadow-xs transition-colors duration-200 hover:bg-am-surface-elevated ${
                              isArtistSelected ? 'border-am-accent' : 'border-am-border'
                            }`}
                          >
                            <div className="mb-4 flex h-[92px] w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-am-surface-elevated shadow-[0_6px_18px_rgba(24,24,27,0.12)]">
                              {artistChannel.thumbnailUrl &&
                              !failedImageKeys[`artist-${artistChannel.id}`] ? (
                                <img
                                  src={artistChannel.thumbnailUrl}
                                  alt={artistChannel.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImageKeys((prev) => ({
                                      ...prev,
                                      [`artist-${artistChannel.id}`]: true,
                                    }))
                                  }
                                  className="h-full w-full rounded-full object-cover"
                                />
                              ) : (
                                <span
                                  aria-hidden="true"
                                  className="text-[34px] font-bold text-am-text/80"
                                >
                                  {(artistChannel.name || 'A').slice(0, 1).toUpperCase()}
                                </span>
                              )}
                            </div>

                            <h3 className="m-0 mb-2 max-w-full truncate text-[26px] font-bold tracking-[-0.5px] text-am-text group-hover:underline">
                              {artistChannel.name}
                            </h3>

                            <div className="flex items-center gap-2 text-[14px] text-am-text-secondary">
                              <span className="rounded-xl bg-zinc-900/[0.06] px-2 py-0.5 text-[12px] font-medium text-am-text">
                                Artist
                              </span>
                              {artistChannel.subscriberCount > 0 && (
                                <span>• {formatSubscriberCount(artistChannel.subscriberCount)}</span>
                              )}
                            </div>

                            <div
                              aria-hidden="true"
                              className="top-result-play absolute right-5 bottom-5 flex h-12 w-12 translate-y-2 items-center justify-center rounded-full bg-am-accent text-[20px] text-white opacity-0 shadow-[0_8px_16px_rgba(24,24,27,0.2)] transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
                            >
                              <i className="bi bi-collection-play-fill text-white" />
                            </div>
                          </div>
                        </div>
                      ) : null;

                      return isChannelSearch && artistCard
                        ? [artistCard, topSongCard]
                        : [topSongCard, artistCard];
                    })()}
                  </div>

                  {/* Right Column: Artist Channel Panel (overshadows Songs when artist box clicked) or Songs List */}
                  {selectedArtist ? (
                    <ArtistChannelPanel
                      artistChannel={selectedArtist}
                      activeTab={artistTab}
                      selectedPlaylistMeta={selectedArtistPlaylist}
                      onChangeTab={onChangeArtistTab}
                      onSelectPlaylist={onSelectArtistPlaylist}
                      onBackFromPlaylist={onBackFromArtistPlaylist}
                      onBack={onBackFromArtist || (() => setSelectedArtist(null))}
                      onShowInfo={setSongInfo}
                      onOpenChannel={openChannel}
                      backLabel="Back to search results"
                    />
                  ) : (
                  <div className="w-full min-w-0">
                    <h2 className="mb-4 border-b-0 pb-0 text-left text-[22px] font-bold text-am-text">
                      Songs
                    </h2>
                    <div className="flex flex-col">
                      {searchResults.slice(0, 20).map((item, index) => {
                        const isMenuOpen = openMenuId === item.id;
                        const liked = isLiked(item.id);
                        return (
                          <div
                            key={item.id || index}
                            role="button"
                            tabIndex={0}
                            onClick={() => addToQueue(searchResults, index)}
                            onKeyDown={handleActivate(index)}
                            className="group flex cursor-pointer items-center gap-4 rounded-lg px-4 py-2 transition-colors duration-200 hover:bg-zinc-900/[0.05]"
                          >
                            <div className="relative h-10 w-[72px] shrink-0 overflow-hidden rounded">
                              <img
                                src={item.thumbnailUrl}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full rounded object-cover"
                              />
                              <div
                                aria-hidden="true"
                                className="song-play-icon absolute inset-0 flex items-center justify-center rounded bg-black/50 text-[16px] text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                              >
                                <i className="bi bi-play-fill" />
                              </div>
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col justify-center text-left">
                              <div className="truncate text-[16px] font-medium text-am-text">
                                {item.title}
                              </div>
                              <ChannelLink
                                name={item.artist}
                                channelId={item.channelId}
                                trackId={item.id}
                                onOpenChannel={openChannel}
                                className="text-[14px] text-am-text-secondary"
                              />
                            </div>

                            <div className="ml-auto grid shrink-0 grid-cols-[2rem_3rem_2rem] items-center gap-2 text-[14px] text-am-text-secondary">
                              <button
                                type="button"
                                aria-label={liked ? `Unlike ${item.title}` : `Like ${item.title}`}
                                title={liked ? 'Unlike' : 'Like'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleLike(item);
                                }}
                                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[16px] leading-none transition-all hover:scale-115 ${
                                  liked ? 'text-am-like' : 'text-am-text-secondary hover:text-am-text'
                                }`}
                              >
                                <i
                                  className={`${liked ? 'bi bi-heart-fill' : 'bi bi-heart'} inline-flex items-center justify-center leading-none`}
                                  aria-hidden="true"
                                />
                              </button>

                              <span className="flex h-8 w-full items-center justify-end text-right text-[13px] leading-none text-am-text-secondary tabular-nums">
                                {formatDuration(item.duration)}
                              </span>

                              <div className="relative flex h-8 w-8 items-center justify-center">
                                <button
                                  type="button"
                                  aria-label={`More options for ${item.title}`}
                                  aria-expanded={isMenuOpen}
                                  title="More options"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setOpenMenuId(isMenuOpen ? null : item.id);
                                  }}
                                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[18px] leading-none text-am-text-secondary transition-colors hover:text-am-text"
                                >
                                  <i
                                    className="bi bi-three-dots-vertical inline-flex items-center justify-center leading-none"
                                    aria-hidden="true"
                                  />
                                </button>
                                {isMenuOpen && (
                                  <TrackActionMenu
                                    song={item}
                                    playlistFolders={playlistFolders}
                                    isLiked={isLiked}
                                    toggleLike={toggleLike}
                                    isQueued={isQueued}
                                    toggleSongInQueue={toggleSongInQueue}
                                    onAddToPlaylist={addSongToPlaylist}
                                    onClose={() => setOpenMenuId(null)}
                                    onStartSleepTimer={startSleepTimer}
                                    onShowInfo={setSongInfo}
                                    closeOnMouseLeave
                                    className="absolute top-full right-0 z-30 mt-1 w-60 rounded-[24px] border border-zinc-900/10 bg-white/95 p-2 shadow-[0_12px_32px_rgba(24,24,27,0.14)] backdrop-blur-xl"
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  )}
                </div>
              ) : (
                BROWSE_CATEGORIES.map((cat) => (
                  <button
                    type="button"
                    key={cat.name}
                    onClick={() => runSearch(cat.query)}
                    aria-label={`Browse ${cat.name}`}
                    className="category-card group relative cursor-pointer border-0 bg-transparent p-0 text-left"
                  >
                    <div
                      className="category-art relative flex items-end overflow-hidden p-4 box-border"
                      style={{ backgroundColor: cat.color }}
                    >
                      {cat.image && (
                        <img
                          src={optimizeCloudinaryUrl(cat.image)}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                      />
                      <span className="relative z-1 text-[18px] font-bold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]">
                        {cat.name}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
            )}
          </>
        )}
      </section>

      {songInfo && (
        <div
          onClick={() => setSongInfo(null)}
          className="fixed inset-0 z-100 grid place-items-center bg-black/45 p-5"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="song-info-title"
            onClick={(event) => event.stopPropagation()}
            onMouseLeave={() => setSongInfo(null)}
            className="w-[min(440px,100%)] rounded-[24px] border border-zinc-900/10 bg-white/95 p-6 text-am-text shadow-[0_20px_50px_rgba(24,24,27,0.18)] backdrop-blur-xl"
          >
            <div className="mb-[18px] flex items-center justify-between">
              <h2 id="song-info-title" className="m-0 text-[20px]">
                Song info
              </h2>
              <button
                type="button"
                aria-label="Close song info"
                onClick={() => setSongInfo(null)}
                className="cursor-pointer border-0 bg-transparent text-[20px] text-am-text-secondary hover:text-am-text"
              >
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
            </div>
            {songInfo.thumbnailUrl && (
              <img
                src={songInfo.thumbnailUrl}
                alt=""
                className="mb-4 block aspect-video w-full rounded-lg object-cover"
              />
            )}
            <h3 className="m-0 mb-1.5 text-[18px] font-normal">
              {songInfo.title || 'Unknown title'}
            </h3>
            <p className="m-0 mb-4 text-am-text-secondary">
              <ChannelLink
                name={songInfo.artist}
                channelId={songInfo.channelId}
                trackId={songInfo.id}
                onOpenChannel={(target) => {
                  setSongInfo(null);
                  openChannel(target);
                }}
              />
            </p>
            <div className="grid grid-cols-2 gap-3 text-[13px] text-am-text-secondary">
              <span>Duration: {formatDuration(songInfo.duration)}</span>
              {songInfo.viewCount > 0 && <span>Views: {formatViewCount(songInfo.viewCount)}</span>}
              {songInfo.id && (
                <span className="col-span-full wrap-anywhere">Track ID: {songInfo.id}</span>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
};

export default SearchPage;
