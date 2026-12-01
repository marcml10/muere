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
import { API_BASE_URL, getAuthHeaders } from '../lib/api';
import ArtistChannelPanel from '../components/ArtistChannelPanel';
import PageBackButton from '../components/PageBackButton';
import TrackActionMenu from '../components/TrackActionMenu';
import ChannelLink from '../components/ChannelLink';

const optimizeCloudinaryUrl = (url) =>
  url ? url.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_fill,w_640,h_400/') : null;

const BROWSE_CATEGORIES = [
  { name: 'Pop', query: 'pop hits music', color: '#148a5c', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062515/pop.jpg' },
  { name: 'Hip-Hop', query: 'hip hop music', color: '#bc5900', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062506/hip-hop.jpg' },
  { name: 'Rock', query: 'rock music', color: '#e91429', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062522/rock.jpg' },
  { name: 'Metal', query: 'heavy metal music', color: '#3f3f46', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062471/metal.jpg' },
  { name: 'Blues', query: 'blues music', color: '#1e3264', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062470/blues.jpg' },
  { name: 'R&B', query: 'r&b soul music', color: '#8d67ab', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062521/R_B.jpg' },
  { name: 'Jazz', query: 'jazz music', color: '#477d95', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062511/jazz.jpg' },
  { name: 'Electronic', query: 'electronic music', color: '#0d73ec', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062512/electronic.jpg' },
  { name: 'Dance', query: 'dance edm music', color: '#d84000', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062505/dance.jpg' },
  { name: 'Classical', query: 'classical music', color: '#7d4b32', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062516/classical.jpg' },
  { name: 'Country', query: 'country music', color: '#a56752', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062511/country.jpg' },
  { name: 'Latin', query: 'latin music', color: '#e1118c', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062512/latin.jpg' },
  { name: 'K-Pop', query: 'k-pop music', color: '#148a08', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062515/k-pop.jpg' },
  { name: 'Acoustic', query: 'acoustic songs', color: '#537aa1', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062496/acoustic.jpg' },
  { name: 'Chill', query: 'chill music', color: '#1e3264', image: 'https://res.cloudinary.com/vhs1kfv7/image/upload/v1796062503/chill.jpg' },
  { name: 'Alternative', query: 'alternative indie music', color: '#e8115b', image: null },
  { name: 'Focus', query: 'lofi focus music', color: '#503750', image: null },
  { name: 'Decades', query: '80s 90s hits music', color: '#ba5d07', image: null },
  { name: 'Fitness', query: 'workout music', color: '#777777', image: null },
  { name: 'Spatial Audio', query: 'spatial audio music', color: '#006450', image: null },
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
  const { isLiked, toggleLike, isArtistLiked, toggleLikeArtist } = useLiked();
  const { currentTrack, isPlaying, togglePlayPause, startSleepTimer } = usePlayback();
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

  const handleSearchResults = useCallback(
    (data) => {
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
    },
    [setSelectedArtist]
  );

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
          headers: getAuthHeaders(),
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
      {/* Top Search Header */}
      <header className="mb-7 flex w-full items-center gap-3">
        <PageBackButton onBack={onBack} disabled={!canGoBack} compact />
        <div className="mx-auto w-full max-w-[720px] flex-1">
          <SearchBar
            query={searchQuery}
            onQueryChange={setSearchQuery}
            onSearchResults={handleSearchResults}
            onLoadingChange={setIsLoading}
            onSearchSubmit={runSearch}
          />
        </div>
        {searchResults && (
          <button
            type="button"
            onClick={clearToCategories}
            className="hidden shrink-0 cursor-pointer rounded-full border border-white/15 bg-[#242424] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#333333] sm:inline-flex"
          >
            Browse all
          </button>
        )}
      </header>

      <section aria-label="Search results and categories">
        {isLoading ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-white/15 border-t-[#1db954]" />
            <span className="text-[14px] font-medium text-[#b3b3b3]">Searching tracks &amp; artists...</span>
          </div>
        ) : (
          <>
            {!searchResults && !selectedArtist && (
              <h1 className="mt-0 mb-5 text-[24px] font-extrabold tracking-tight text-white">
                Browse all
              </h1>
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
              <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-white/10 bg-[#181818] px-6 py-12 text-center">
                <i className="bi bi-search mb-3 text-[34px] text-[#1db954]" aria-hidden="true" />
                <h2 className="m-0 mb-1.5 text-[20px] font-bold text-white">
                  {searchError ? 'Search unavailable' : 'No results found'}
                </h2>
                <p className="m-0 mb-5 max-w-md text-[13.5px] text-[#b3b3b3]">
                  {searchError
                    ? searchError
                    : `No matching songs were found${searchQuery ? ` for "${searchQuery}"` : ''}.`}
                </p>
                <button
                  type="button"
                  onClick={clearToCategories}
                  className="cursor-pointer rounded-full border-0 bg-[#1db954] px-5 py-2 text-[13px] font-bold text-black transition-transform hover:scale-105"
                >
                  Browse categories
                </button>
              </div>
            ) : (
              <div className={searchResults ? '' : 'category-grid'}>
                {searchResults && searchResults.length > 0 ? (
                  <div className="spotify-search-layout grid w-full grid-cols-[minmax(300px,380px)_minmax(0,1fr)] items-start gap-7">
                    {/* Left Column: Top Result & Artist */}
                    <div className="flex w-full min-w-0 flex-col gap-6 lg:sticky lg:top-4">
                      {(() => {
                        const topSongCard = (
                          <div key="top-song">
                            <h2 className="mt-0 mb-3 text-[20px] font-extrabold text-white">
                              {isChannelSearch && artistChannel ? 'Top song' : 'Top result'}
                            </h2>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => addToQueue(searchResults, 0)}
                              onKeyDown={handleActivate(0)}
                              className="sp-card group relative cursor-pointer p-5"
                            >
                              <img
                                src={searchResults[0].thumbnailUrl}
                                alt={searchResults[0].title}
                                referrerPolicy="no-referrer"
                                className="mb-4 h-24 w-24 rounded-lg object-cover shadow-[0_8px_24px_rgba(0,0,0,0.55)]"
                              />
                              <h3 className="m-0 mb-1.5 truncate text-[24px] font-extrabold tracking-tight text-white">
                                {searchResults[0].title}
                              </h3>
                              <div className="flex flex-wrap items-center gap-1.5 pr-14 text-[13px] text-[#b3b3b3]">
                                <span className="rounded-full bg-[#242424] px-2.5 py-0.5 text-[11px] font-bold text-white uppercase">
                                  Song
                                </span>
                                <ChannelLink
                                  name={searchResults[0].artist}
                                  channelId={searchResults[0].channelId}
                                  trackId={searchResults[0].id}
                                  onOpenChannel={openChannel}
                                  className="font-semibold text-[#e5e2e1] hover:text-white"
                                />
                                {searchResults[0].viewCount > 0 && (
                                  <span>• {formatViewCount(searchResults[0].viewCount)}</span>
                                )}
                              </div>

                              <div
                                aria-hidden="true"
                                className="absolute right-5 bottom-5 flex h-12 w-12 translate-y-2 items-center justify-center rounded-full bg-[#1db954] text-[24px] text-black opacity-0 shadow-[0_8px_24px_rgba(29,185,84,0.45)] transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
                              >
                                <i className="bi bi-play-fill ml-0.5" />
                              </div>
                            </div>
                          </div>
                        );

                        const isArtistSelected = Boolean(
                          selectedArtist && selectedArtist.id === artistChannel?.id
                        );
                        const artistLiked = Boolean(
                          artistChannel?.id && isArtistLiked(artistChannel.id)
                        );

                        const artistCard = artistChannel ? (
                          <div key="artist-channel">
                            <h2 className="mt-0 mb-3 text-[20px] font-extrabold text-white">
                              {isChannelSearch ? 'Top result' : 'Artist'}
                            </h2>
                            <div
                              role="button"
                              tabIndex={0}
                              aria-pressed={isArtistSelected}
                              onClick={() =>
                                isArtistSelected
                                  ? onBackFromArtist
                                    ? onBackFromArtist()
                                    : setSelectedArtist(null)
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
                              className={`sp-card group relative flex cursor-pointer flex-col items-start p-5 ${
                                isArtistSelected ? 'ring-1 ring-[#1db954]' : ''
                              }`}
                            >
                              {artistChannel.id && (
                                <button
                                  type="button"
                                  aria-label={
                                    artistLiked
                                      ? `Unlike ${artistChannel.name}`
                                      : `Like ${artistChannel.name}`
                                  }
                                  aria-pressed={artistLiked}
                                  title={
                                    artistLiked
                                      ? 'Remove from Liked Artists'
                                      : 'Save to Liked Artists'
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleLikeArtist(artistChannel);
                                  }}
                                  className={`absolute top-4 right-4 grid h-9 w-9 cursor-pointer place-items-center rounded-full border bg-[#242424] transition-all hover:scale-110 ${
                                    artistLiked
                                      ? 'border-[#1db954]/50 text-[#1db954]'
                                      : 'border-white/10 text-[#b3b3b3] hover:border-white/30 hover:text-white'
                                  }`}
                                >
                                  <i
                                    className={`bi ${artistLiked ? 'bi-heart-fill' : 'bi-heart'} text-[15px]`}
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                              <div className="mb-4 flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#242424] shadow-[0_8px_24px_rgba(0,0,0,0.55)]">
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
                                    className="text-[32px] font-extrabold text-white"
                                  >
                                    {(artistChannel.name || 'A').slice(0, 1).toUpperCase()}
                                  </span>
                                )}
                              </div>

                              <h3 className="m-0 mb-1.5 max-w-full truncate text-[24px] font-extrabold tracking-tight text-white group-hover:underline">
                                {artistChannel.name}
                              </h3>

                              <div className="flex items-center gap-2 text-[13px] text-[#b3b3b3]">
                                <span className="rounded-full bg-[#242424] px-2.5 py-0.5 text-[11px] font-bold text-white uppercase">
                                  Artist
                                </span>
                                {artistChannel.subscriberCount > 0 && (
                                  <span>• {formatSubscriberCount(artistChannel.subscriberCount)}</span>
                                )}
                              </div>

                              <div
                                aria-hidden="true"
                                className="absolute right-5 bottom-5 flex h-12 w-12 translate-y-2 items-center justify-center rounded-full bg-[#1db954] text-[20px] text-black opacity-0 shadow-[0_8px_24px_rgba(29,185,84,0.45)] transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
                              >
                                <i className="bi bi-collection-play-fill" />
                              </div>
                            </div>
                          </div>
                        ) : null;

                        return isChannelSearch && artistCard
                          ? [artistCard, topSongCard]
                          : [topSongCard, artistCard];
                      })()}
                    </div>

                    {/* Right Column: Artist Channel Panel or Songs List */}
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
                        <h2 className="mt-0 mb-3 text-[20px] font-extrabold text-white">Songs</h2>
                        <div className="flex flex-col gap-0.5 rounded-xl bg-[#181818]/60 p-1.5">
                          {searchResults.slice(0, 20).map((item, index) => {
                            const isMenuOpen = openMenuId === item.id;
                            const liked = isLiked(item.id);
                            const isCurrentRow = currentTrack?.id === item.id;
                            return (
                              <div
                                key={item.id || index}
                                role="button"
                                tabIndex={0}
                                onClick={() =>
                                  isCurrentRow ? togglePlayPause() : addToQueue(searchResults, index)
                                }
                                onKeyDown={handleActivate(index)}
                                className={`group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors ${
                                  isCurrentRow ? 'bg-white/10' : 'hover:bg-white/[0.07]'
                                }`}
                              >
                                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[#282828]">
                                  <img
                                    src={item.thumbnailUrl}
                                    alt={item.title}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                  <div
                                    aria-hidden="true"
                                    className="absolute inset-0 flex items-center justify-center bg-black/55 text-[16px] text-white opacity-0 transition-opacity group-hover:opacity-100"
                                  >
                                    <i
                                      className={`bi ${
                                        isCurrentRow && isPlaying ? 'bi-pause-fill' : 'bi-play-fill'
                                      }`}
                                    />
                                  </div>
                                </div>

                                <div className="flex min-w-0 flex-1 flex-col justify-center text-left">
                                  <div
                                    className={`truncate text-[14px] font-semibold ${
                                      isCurrentRow ? 'text-[#1db954]' : 'text-white'
                                    }`}
                                  >
                                    {item.title}
                                  </div>
                                  <ChannelLink
                                    name={item.artist}
                                    channelId={item.channelId}
                                    trackId={item.id}
                                    onOpenChannel={openChannel}
                                    className="text-[12.5px] text-[#b3b3b3] hover:text-white"
                                  />
                                </div>

                                <div className="ml-auto flex shrink-0 items-center gap-1.5 text-[#b3b3b3]">
                                  <button
                                    type="button"
                                    aria-label={liked ? `Unlike ${item.title}` : `Like ${item.title}`}
                                    title={liked ? 'Unlike' : 'Like'}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleLike(item);
                                    }}
                                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent transition-transform hover:scale-110 ${
                                      liked ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
                                    }`}
                                  >
                                    <i
                                      className={
                                        liked ? 'bi bi-heart-fill text-[14px]' : 'bi bi-heart text-[14px]'
                                      }
                                      aria-hidden="true"
                                    />
                                  </button>

                                  <span className="hidden w-12 text-right font-mono text-[12px] text-[#b3b3b3] tabular-nums sm:inline">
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
                                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[16px] text-[#b3b3b3] transition-colors hover:bg-white/10 hover:text-white"
                                    >
                                      <i className="bi bi-three-dots" aria-hidden="true" />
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
                                        className="absolute top-full right-0 z-30 mt-1 w-60 rounded-xl border border-white/10 bg-[#282828] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)]"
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
                      className="group relative cursor-pointer border-0 bg-transparent p-0 text-left"
                    >
                      <div
                        className="category-art relative flex items-start overflow-hidden p-4 box-border shadow-md transition-transform duration-200 group-hover:scale-[1.02]"
                        style={{ backgroundColor: cat.color }}
                      >
                        {cat.image && (
                          <img
                            src={optimizeCloudinaryUrl(cat.image)}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="absolute -right-3 -bottom-3 h-24 w-24 rotate-[22deg] rounded-lg object-cover shadow-xl transition-transform duration-300 group-hover:scale-105"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        )}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-br from-black/20 via-transparent to-black/40"
                        />
                        <span className="relative z-10 text-[18px] font-extrabold tracking-tight text-white drop-shadow">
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
          className="fixed inset-0 z-140 grid place-items-center bg-black/70 p-5 backdrop-blur-sm"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="song-info-title"
            onClick={(event) => event.stopPropagation()}
            onMouseLeave={() => setSongInfo(null)}
            className="w-[min(440px,100%)] rounded-2xl border border-white/10 bg-[#181818] p-6 text-white shadow-[0_24px_60px_rgba(0,0,0,0.8)]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="song-info-title" className="m-0 text-[18px] font-bold">
                Song info
              </h2>
              <button
                type="button"
                aria-label="Close song info"
                onClick={() => setSongInfo(null)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#b3b3b3] hover:bg-white/10 hover:text-white"
              >
                <i className="bi bi-x-lg text-[14px]" aria-hidden="true" />
              </button>
            </div>
            {songInfo.thumbnailUrl && (
              <img
                src={songInfo.thumbnailUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="mb-4 block aspect-video w-full rounded-xl object-cover"
              />
            )}
            <h3 className="m-0 mb-1 text-[17px] font-bold text-white">
              {songInfo.title || 'Unknown title'}
            </h3>
            <div className="m-0 mb-4 text-[13.5px] text-[#b3b3b3]">
              <ChannelLink
                name={songInfo.artist}
                channelId={songInfo.channelId}
                trackId={songInfo.id}
                onOpenChannel={(target) => {
                  setSongInfo(null);
                  openChannel(target);
                }}
                className="hover:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#242424] p-3 font-mono text-[12px] text-[#b3b3b3]">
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
