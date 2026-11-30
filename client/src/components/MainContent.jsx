import { useEffect, useState } from 'react';
import { useAuth } from '../playback/AuthContext';
import { usePlayback } from '../playback/playBack';
import { useQueue } from '../playback/QueueContext';
import { useRecentlyPlayed } from '../recommendations/recommendations';
import { useLiked } from '../playback/LikedContext';
import { usePlaylists } from '../playback/PlaylistsContext';
import { formatDuration } from '../search/resultFilter';
import TrackActionMenu from './TrackActionMenu';
import ChannelLink from './ChannelLink';
import PageBackButton from './PageBackButton';
import { API_BASE_URL } from '../lib/api';

const MOOD_CHIPS = [
  { label: 'Energize', query: 'energize upbeat workout music' },
  { label: 'Feel good', query: 'feel good happy hits music' },
  { label: 'Relax', query: 'relax chill acoustic music' },
  { label: 'Workout', query: 'workout gym hits music' },
  { label: 'Sad', query: 'sad emotional songs' },
  { label: 'Party', query: 'party dance hits music' },
  { label: 'Focus', query: 'lofi focus instrumental music' },
  { label: 'Romance', query: 'romantic love songs' },
  { label: 'Sleep', query: 'sleep ambient calm music' },
];

const HOME_TABS = [
  { id: 'trending', label: 'Trending' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'playlists', label: 'Playlists' },
];

const parseTrackTitle = (rawTitle) => {
  const isExplicit = /\[E\]|\(Explicit\)|\[Explicit\]/i.test(rawTitle);
  const clean = String(rawTitle || '')
    .replace(/\s*\[E\]\s*/gi, '')
    .replace(/\s*\(Explicit\)\s*/gi, '')
    .replace(/\s*\[Explicit\]\s*/gi, '')
    .trim();

  return {
    title: clean || rawTitle || 'Unknown title',
    isExplicit,
  };
};

const resolveDurationSeconds = (track) => {
  if (!track) return 0;
  if (Number(track.duration) > 0) return Number(track.duration);
  if (Number(track.durationMs) > 0) return Math.floor(Number(track.durationMs) / 1000);
  return 0;
};

const shuffleList = (items) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const computeMenuPosition = (rect) => {
  const menuWidth = 230;
  const approxHeight = 270;
  const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
  const openUpward = rect.bottom + approxHeight > window.innerHeight - 84;
  return openUpward
    ? { left, bottom: Math.max(12, window.innerHeight - rect.top + 8) }
    : { left, top: rect.bottom + 8 };
};

const EmptyStateCard = ({ iconClass, iconToneClass, message, ctaLabel, onAction }) => (
  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-900/10 bg-zinc-900/[0.03] px-5 py-4">
    <div className="flex items-center gap-3 text-left">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${iconToneClass}`}>
        <i className={`bi ${iconClass}`} aria-hidden="true" />
      </span>
      <p className="m-0 text-[13.5px] text-am-text-secondary">{message}</p>
    </div>
    <button
      type="button"
      onClick={onAction}
      className="min-h-9 cursor-pointer rounded-full border border-zinc-900/12 bg-white px-4 text-[12.5px] font-semibold text-am-text shadow-xs transition-colors hover:bg-zinc-100"
    >
      {ctaLabel}
    </button>
  </div>
);

const formatClockTime = (seconds) => {
  if (!seconds || Number.isNaN(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

const MainContent = ({
  onNavigate,
  onOpenChannel,
  onTriggerSearch,
  onSelectFolder,
  onOpenCurrentSong,
  onBack,
  canGoBack = false,
}) => {
  const { user, isAuthenticated, signInWithGoogle } = useAuth();
  const {
    currentTrack,
    isPlaying,
    togglePlayPause,
    playTrack,
    currentTime,
    duration,
    seekTo,
  } = usePlayback();
  const {
    queue,
    playQueue,
    playQueueItem,
    toggleQueue,
    isQueued,
    toggleSongInQueue,
  } = useQueue();
  const recentlyPlayed = useRecentlyPlayed(15);
  const { likedSongs, isLiked, toggleLike } = useLiked();
  const { folders: playlistFolders, addSongToFolder } = usePlaylists();

  const [homeQuery, setHomeQuery] = useState('');
  const [activeTab, setActiveTab] = useState('trending');
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [trendingTracks, setTrendingTracks] = useState([]);
  const [isLoadingTrending, setIsLoadingTrending] = useState(true);
  const [activeMenu, setActiveMenu] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchTrending = async () => {
      try {
        setIsLoadingTrending(true);
        const res = await fetch(`${API_BASE_URL}/api/trending`);
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        const data = await res.json();
        const tracks = Array.isArray(data.tracks) ? data.tracks : Array.isArray(data) ? data : [];
        if (isMounted) {
          setTrendingTracks(tracks);
        }
      } catch (err) {
        console.error('Failed to load trending songs:', err);
      } finally {
        if (isMounted) {
          setIsLoadingTrending(false);
        }
      }
    };

    fetchTrending();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const closeMenu = () => setActiveMenu(null);
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setActiveMenu(null);
    };
    document.addEventListener('click', closeMenu);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', closeMenu);
    return () => {
      document.removeEventListener('click', closeMenu);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', closeMenu);
    };
  }, []);

  const addSongToPlaylist = (folderId, song) => {
    addSongToFolder(folderId, song);
    setActiveMenu(null);
  };

  const handlePlayFromList = (list, index, fallbackSong) => {
    if (Array.isArray(list) && list.length > 0) {
      playQueue(list, index);
    } else if (fallbackSong) {
      playTrack(fallbackSong);
    }
  };

  const openMenuFromButton = (event, menuKey, song) => {
    event.preventDefault();
    event.stopPropagation();
    if (activeMenu?.key === menuKey) {
      setActiveMenu(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setActiveMenu({
      key: menuKey,
      song,
      position: computeMenuPosition(rect),
    });
  };

  const handleHomeSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = homeQuery.trim();
    if (!trimmed) {
      onNavigate?.('search');
      return;
    }
    onTriggerSearch?.(trimmed);
  };

  const spotlight = currentTrack
    ? {
        track: currentTrack,
        badge: isPlaying ? 'Now Playing' : 'Resume Track',
        isCurrent: true,
        list: [currentTrack],
        index: 0,
      }
    : recentlyPlayed.length > 0
      ? {
          track: recentlyPlayed[0],
          badge: 'Jump Back In',
          isCurrent: false,
          list: recentlyPlayed,
          index: 0,
        }
      : trendingTracks.length > 0
        ? {
            track: trendingTracks[0],
            badge: 'Trending #1',
            isCurrent: false,
            list: trendingTracks,
            index: 0,
          }
        : null;

  const spotlightTitle = spotlight ? parseTrackTitle(spotlight.track.title) : null;
  const spotlightLiked = Boolean(spotlight && isLiked(spotlight.track.id));
  const spotlightDuration =
    spotlight?.isCurrent && duration > 0
      ? duration
      : resolveDurationSeconds(spotlight?.track);
  const spotlightCurrent = spotlight?.isCurrent && Number.isFinite(currentTime) ? currentTime : 0;
  const spotlightProgressPct =
    spotlightDuration > 0 ? Math.min(100, Math.max(0, (spotlightCurrent / spotlightDuration) * 100)) : 0;

  const dailyArtwork = trendingTracks[1]?.thumbnailUrl || trendingTracks[0]?.thumbnailUrl;
  const visibleRecent = showAllRecent ? recentlyPlayed : recentlyPlayed.slice(0, 6);
  const activeTrackList =
    activeTab === 'trending' ? trendingTracks : activeTab === 'favorites' ? likedSongs : [];

  return (
    <main className="main-content main-content--home">
      {/* Center Spatial Glass Workspace */}
      <section
        aria-label="Discover music"
        className="spatial-glass-panel home-center-panel flex flex-col gap-4.5 p-5 pb-24 sm:p-6 sm:pb-24"
      >
        {/* Top Search & User Header */}
        <header className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <PageBackButton onBack={onBack} disabled={!canGoBack} compact />
          <form
            role="search"
            onSubmit={handleHomeSearchSubmit}
            className="relative min-w-[200px] flex-1"
          >
            <i
              className="bi bi-search pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[13.5px] text-am-text-secondary"
              aria-hidden="true"
            />
            <input
              type="search"
              value={homeQuery}
              onChange={(e) => setHomeQuery(e.target.value)}
              placeholder="Search by artists, songs or albums"
              aria-label="Search music"
              className="w-full rounded-xl border border-zinc-900/10 bg-zinc-900/[0.045] py-2 pr-10 pl-10 text-[13.5px] font-normal text-am-text placeholder-zinc-500 transition-colors outline-none focus:border-zinc-900/35 focus:bg-white"
            />
            {homeQuery && (
              <button
                type="submit"
                aria-label="Run search"
                className="absolute top-1/2 right-1.5 grid h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-0 bg-am-accent text-white transition-transform hover:scale-105"
              >
                <i className="bi bi-arrow-right text-[13px]" aria-hidden="true" />
              </button>
            )}
          </form>

          <div className="flex items-center gap-2">
            {likedSongs.length > 0 && (
              <button
                type="button"
                onClick={() => playQueue(shuffleList(likedSongs), 0)}
                title="Shuffle Liked Songs"
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-zinc-900/10 bg-zinc-900/[0.045] px-3.5 text-[12.5px] font-semibold text-am-text transition-colors hover:bg-zinc-900/[0.09]"
              >
                <i className="bi bi-shuffle text-am-text" aria-hidden="true" />
                <span className="hidden sm:inline">Shuffle</span>
              </button>
            )}

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => onNavigate?.('profile')}
                aria-label="Open profile"
                title={user?.name || user?.email || 'Profile'}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-zinc-900/10 bg-zinc-900/[0.045] pr-3 pl-1.5 text-[12.5px] font-medium text-am-text transition-colors hover:bg-zinc-900/[0.09]"
              >
                {user?.image ? (
                  <img
                    src={user.image}
                    alt={user.name || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-am-accent text-[11px] font-bold text-white">
                    {(user?.name || user?.email || 'U').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {(user?.name || 'Profile').split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate?.('profile')}
                aria-label="Open profile"
                title="Profile"
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-zinc-900/10 bg-zinc-900/[0.045] text-am-text-secondary transition-colors hover:bg-zinc-900/[0.09] hover:text-am-text"
              >
                <i className="bi bi-person text-[16px]" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        {/* Mood & Genre Chips Row */}
        <div
          aria-label="Mood and genre filters"
          className="flex shrink-0 flex-wrap items-center gap-2"
        >
          {MOOD_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => onTriggerSearch?.(chip.query)}
              title={`Search ${chip.label}`}
              className="shrink-0 cursor-pointer rounded-lg border border-zinc-900/10 bg-zinc-900/[0.04] px-3 py-1.5 text-[12px] font-medium whitespace-nowrap text-zinc-700 transition-colors hover:border-zinc-900/20 hover:bg-zinc-900/[0.09] hover:text-am-text"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* 2-Card Hero Row */}
        <section
          aria-label="Featured playlists and current playback"
          className="grid shrink-0 gap-3.5 md:grid-cols-[minmax(185px,0.72fr)_minmax(0,1.48fr)]"
        >
          {/* Left Hero Card: Playlist of the Day */}
          <div className="group relative flex min-h-[212px] flex-col justify-between overflow-hidden rounded-2xl border border-zinc-900/10 bg-gradient-to-br from-zinc-200/80 via-zinc-100 to-white p-4.5 shadow-sm">
            <div>
              <p className="m-0 text-[11.5px] font-medium text-am-text-secondary">
                {isLoadingTrending ? 'Loading tracks...' : `${trendingTracks.length} songs`}
              </p>
              <h1 className="mt-1 mb-0 text-[18px] leading-[1.25] font-semibold tracking-[-0.2px] text-am-text">
                Playlist of the day
              </h1>
            </div>

            <button
              type="button"
              disabled={trendingTracks.length === 0}
              onClick={() => playQueue(trendingTracks, 0)}
              aria-label="Play Playlist of the day"
              className="relative mx-auto mt-3 block h-28 w-28 cursor-pointer overflow-hidden rounded-xl border border-zinc-900/10 bg-zinc-200 p-0 shadow-[0_12px_24px_rgba(15,23,42,0.14)] transition-transform duration-200 hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {dailyArtwork ? (
                <img
                  src={dailyArtwork}
                  alt="Playlist of the day cover"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-am-text-secondary">
                  <i className="bi bi-music-note-list text-2xl" aria-hidden="true" />
                </div>
              )}
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center bg-black/35 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100"
              >
                <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#18181b] shadow-md">
                  <i className="bi bi-play-fill ml-0.5 text-[18px]" />
                </span>
              </span>
            </button>
          </div>

          {/* Right Hero Card: Current / Featured Track */}
          {spotlight ? (
            <div className="relative flex min-h-[212px] flex-col justify-between overflow-hidden rounded-2xl border border-zinc-900/10 bg-zinc-100 p-5 shadow-sm">
              {spotlight.track.thumbnailUrl && (
                <img
                  src={spotlight.track.thumbnailUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-2xl saturate-0"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/85 via-zinc-100/75 to-zinc-200/85"
              />

              {/* Top Row: Badge + Clean Icon Actions */}
              <div className="relative z-1 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-[12px] text-am-text-secondary">
                  {spotlight.isCurrent && isPlaying && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-am-text" aria-hidden="true" />
                  )}
                  <span className="truncate font-medium">{spotlight.badge}</span>
                </div>

                <div className="flex items-center gap-0.5">
                  {spotlight.isCurrent && onOpenCurrentSong && (
                    <button
                      type="button"
                      onClick={onOpenCurrentSong}
                      aria-label="Open full player"
                      title="Open full player"
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-zinc-600 transition-colors hover:bg-zinc-900/[0.08] hover:text-am-text"
                    >
                      <i className="bi bi-arrows-angle-expand text-[12px]" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleLike(spotlight.track)}
                    aria-label={spotlightLiked ? 'Remove from Liked Songs' : 'Like song'}
                    aria-pressed={spotlightLiked}
                    className={`grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent transition-colors hover:bg-zinc-900/[0.08] ${
                      spotlightLiked ? 'text-am-text' : 'text-zinc-600 hover:text-am-text'
                    }`}
                  >
                    <i
                      className={`bi ${spotlightLiked ? 'bi-heart-fill' : 'bi-heart'} text-[13.5px]`}
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => openMenuFromButton(e, `hero-${spotlight.track.id}`, spotlight.track)}
                    aria-label={`More options for ${spotlightTitle.title}`}
                    aria-expanded={activeMenu?.key === `hero-${spotlight.track.id}`}
                    className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-zinc-600 transition-colors hover:bg-zinc-900/[0.08] hover:text-am-text"
                  >
                    <i className="bi bi-three-dots-vertical text-[14px]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Center Row: Artwork + Metadata + Play/Pause Button */}
              <div className="relative z-1 my-2 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    spotlight.isCurrent
                      ? onOpenCurrentSong?.()
                      : handlePlayFromList(spotlight.list, spotlight.index, spotlight.track)
                  }
                  aria-label={spotlight.isCurrent ? 'Open Now Playing view' : `Play ${spotlightTitle.title}`}
                  className="h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-zinc-900/12 bg-zinc-200 p-0 shadow-sm transition-transform hover:scale-[1.03]"
                >
                  {spotlight.track.thumbnailUrl ? (
                    <img
                      src={spotlight.track.thumbnailUrl}
                      alt={spotlightTitle.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-am-text-secondary">
                      <i className="bi bi-music-note-beamed text-2xl" aria-hidden="true" />
                    </div>
                  )}
                </button>

                <div className="min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-1.5">
                    <h2 className="m-0 truncate text-[19px] font-semibold tracking-[-0.25px] text-am-text sm:text-[21px]">
                      {spotlightTitle.title}
                    </h2>
                    {spotlightTitle.isExplicit && (
                      <span className="shrink-0 rounded-[3px] bg-zinc-900/12 px-1 py-0.5 text-[9px] leading-none font-bold text-am-text uppercase">
                        E
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 mb-0 truncate text-[13px] font-normal text-am-text-secondary">
                    <ChannelLink
                      name={spotlight.track.artist}
                      channelId={spotlight.track.channelId}
                      trackId={spotlight.track.id}
                      onOpenChannel={onOpenChannel}
                    />
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    spotlight.isCurrent
                      ? togglePlayPause()
                      : handlePlayFromList(spotlight.list, spotlight.index, spotlight.track)
                  }
                  aria-label={spotlight.isCurrent && isPlaying ? 'Pause' : `Play ${spotlightTitle.title}`}
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-am-accent text-white shadow-md transition-transform hover:scale-106"
                >
                  <i
                    className={`bi ${spotlight.isCurrent && isPlaying ? 'bi-pause-fill' : 'bi-play-fill ml-0.5'} text-[21px]`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Bottom Scrubber Bar */}
              <div className="relative z-1 flex items-center gap-2.5 text-[11px] font-medium text-am-text-secondary tabular-nums">
                <span>{spotlight.isCurrent ? formatClockTime(spotlightCurrent) : '0:00'}</span>
                <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-zinc-900/15">
                  <div
                    className="h-full rounded-full bg-zinc-900 transition-[width] duration-150"
                    style={{ width: `${spotlight.isCurrent ? spotlightProgressPct : 0}%` }}
                  />
                  {spotlight.isCurrent && spotlightDuration > 0 && (
                    <input
                      type="range"
                      min="0"
                      max={spotlightDuration}
                      value={spotlightCurrent}
                      aria-label="Seek featured track"
                      onChange={(e) => seekTo(Number(e.target.value))}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  )}
                </div>
                <span>{spotlightDuration > 0 ? formatClockTime(spotlightDuration) : '--:--'}</span>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[208px] items-center justify-between rounded-2xl border border-zinc-900/10 bg-zinc-100 p-6">
              <div>
                <h2 className="m-0 text-[18px] font-bold text-am-text">Start listening</h2>
                <p className="mt-1 mb-4 text-[13px] text-am-text-secondary">
                  Search any artist, album, or track to start your queue.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate?.('search')}
                  className="cursor-pointer rounded-full border-0 bg-am-accent px-4 py-2 text-[13px] font-semibold text-white"
                >
                  Explore Music
                </button>
              </div>
              <i className="bi bi-vinyl text-5xl text-zinc-900/15" aria-hidden="true" />
            </div>
          )}
        </section>

        {/* Tabbed Library / Charts Section */}
        <section aria-label="Home track collections" className="flex shrink-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-900/10">
            <div role="tablist" aria-label="Home music views" className="flex items-center gap-6">
              {HOME_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative cursor-pointer border-0 bg-transparent px-0.5 pt-1 pb-2.5 text-[13.5px] font-semibold transition-colors ${
                      selected ? 'text-am-text' : 'text-am-text-secondary hover:text-am-text'
                    }`}
                  >
                    {tab.label}
                    {selected && (
                      <span
                        aria-hidden="true"
                        className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-zinc-900"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {activeTab === 'trending' && trendingTracks.length > 0 && (
              <span className="pb-2 text-[12px] font-medium text-am-text-secondary">
                Top {trendingTracks.length} global
              </span>
            )}
            {activeTab === 'favorites' && (
              <button
                type="button"
                onClick={() => onNavigate?.('liked')}
                className="cursor-pointer border-0 bg-transparent pb-2 text-[12.5px] font-semibold text-am-text-secondary transition-colors hover:text-am-text"
              >
                Open Liked ({likedSongs.length}) →
              </button>
            )}
            {activeTab === 'playlists' && (
              <button
                type="button"
                onClick={() => onNavigate?.('playlists')}
                className="cursor-pointer border-0 bg-transparent pb-2 text-[12.5px] font-semibold text-am-text-secondary transition-colors hover:text-am-text"
              >
                Manage Playlists →
              </button>
            )}
          </div>

          {activeTab === 'playlists' ? (
            playlistFolders.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {playlistFolders.map((folder) => {
                  const cover = folder.songs?.[0]?.thumbnailUrl;
                  return (
                    <div
                      key={folder.id}
                      className="flex items-center gap-3 rounded-2xl border border-zinc-900/10 bg-zinc-900/[0.03] p-3 transition-colors hover:bg-zinc-900/[0.06]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onSelectFolder ? onSelectFolder(folder.id) : onNavigate?.('playlists')
                        }
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 border-0 bg-transparent p-0 text-left"
                      >
                        {cover ? (
                          <img
                            src={cover}
                            alt={folder.name}
                            referrerPolicy="no-referrer"
                            className="h-12 w-12 shrink-0 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-zinc-900/[0.06] text-am-text-secondary">
                            <i className="bi bi-music-note-list text-lg" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px] font-semibold text-am-text">
                            {folder.name}
                          </div>
                          <div className="truncate text-[12px] text-am-text-secondary">
                            {folder.songs?.length || 0} {folder.songs?.length === 1 ? 'song' : 'songs'}
                          </div>
                        </div>
                      </button>

                      {folder.songs?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => playQueue(folder.songs, 0)}
                          aria-label={`Play ${folder.name}`}
                          className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-zinc-900/10 bg-white text-am-text shadow-xs transition-colors hover:border-transparent hover:bg-am-accent hover:text-white"
                        >
                          <i className="bi bi-play-fill text-[16px]" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyStateCard
                iconClass="bi-folder-plus text-[18px]"
                iconToneClass="bg-zinc-900/[0.06] text-am-text"
                message="You haven't created any playlists yet."
                ctaLabel="Create Playlist"
                onAction={() => onNavigate?.('playlists')}
              />
            )
          ) : activeTab === 'trending' && isLoadingTrending ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-xl bg-zinc-900/[0.06]"
                />
              ))}
            </div>
          ) : activeTrackList.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              {activeTrackList.map((song, index) => {
                const itemKey = `${activeTab}-${song.id || index}`;
                const isMenuOpen = activeMenu?.key === itemKey;
                const { title, isExplicit } = parseTrackTitle(song.title);
                const liked = isLiked(song.id);
                const isCurrentRow = currentTrack?.id === song.id;
                const durationSec = resolveDurationSeconds(song);

                return (
                  <div
                    key={itemKey}
                    className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-zinc-900/[0.05] ${
                      isCurrentRow ? 'bg-zinc-900/[0.07]' : ''
                    }`}
                  >
                    {isCurrentRow ? (
                      <button
                        type="button"
                        onClick={togglePlayPause}
                        aria-label={isPlaying ? `Pause ${title}` : `Resume ${title}`}
                        className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-am-text"
                      >
                        <i
                          className={`bi ${isPlaying ? 'bi-pause-circle-fill' : 'bi-play-circle-fill'} text-[16px] text-am-text`}
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <span className="w-6 shrink-0 text-center text-[12px] font-medium text-zinc-400 tabular-nums">
                        {index + 1}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        isCurrentRow
                          ? togglePlayPause()
                          : handlePlayFromList(activeTrackList, index, song)
                      }
                      aria-label={`Play ${title}`}
                      className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-lg border-0 bg-zinc-200 p-0"
                    >
                      {song.thumbnailUrl ? (
                        <img
                          src={song.thumbnailUrl}
                          alt={title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-am-text-secondary">
                          <i className="bi bi-music-note-beamed text-[15px]" aria-hidden="true" />
                        </div>
                      )}
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <i className="bi bi-play-fill text-[16px]" />
                      </span>
                    </button>

                    <div className="grid min-w-0 flex-1 items-center gap-x-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
                      <button
                        type="button"
                        onClick={() =>
                          isCurrentRow
                            ? togglePlayPause()
                            : handlePlayFromList(activeTrackList, index, song)
                        }
                        className="flex min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-left"
                      >
                        <span
                          className={`truncate text-[13.5px] ${
                            isCurrentRow ? 'font-semibold text-am-text' : 'font-medium text-am-text'
                          }`}
                          title={title}
                        >
                          {title}
                        </span>
                        {isExplicit && (
                          <span className="shrink-0 rounded-[2px] bg-zinc-900/12 px-[3px] py-px text-[9px] leading-none font-bold text-am-text uppercase">
                            E
                          </span>
                        )}
                      </button>

                      <ChannelLink
                        name={song.artist}
                        channelId={song.channelId}
                        trackId={song.id}
                        onOpenChannel={onOpenChannel}
                        className="block text-[12px] text-am-text-secondary md:text-[12.5px]"
                      />
                    </div>

                    <span className="hidden w-12 shrink-0 text-right text-[12px] text-am-text-secondary tabular-nums sm:inline">
                      {durationSec > 0 ? formatDuration(durationSec) : '--:--'}
                    </span>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        aria-label={liked ? `Unlike ${title}` : `Like ${title}`}
                        aria-pressed={liked}
                        onClick={() => toggleLike(song)}
                        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent transition-colors hover:bg-zinc-900/[0.08] ${
                          liked ? 'text-am-text' : 'text-zinc-400 hover:text-am-text'
                        }`}
                      >
                        <i className={`bi ${liked ? 'bi-heart-fill' : 'bi-heart'} text-[13.5px]`} aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-zinc-400 transition-colors hover:bg-zinc-900/[0.08] hover:text-am-text"
                        aria-label={`More options for ${title}`}
                        aria-expanded={isMenuOpen}
                        title="More options"
                        onClick={(e) => openMenuFromButton(e, itemKey, song)}
                      >
                        <i className="bi bi-three-dots-vertical text-[14px]" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyStateCard
              iconClass={activeTab === 'favorites' ? 'bi-heart-fill text-[16px]' : 'bi-music-note-list text-[18px]'}
              iconToneClass="bg-zinc-900/[0.06] text-am-text"
              message={
                activeTab === 'favorites'
                  ? 'Tap the heart on any track to build your Favorites list.'
                  : 'No trending songs available at the moment.'
              }
              ctaLabel="Search Songs"
              onAction={() => onNavigate?.('search')}
            />
          )}
        </section>
      </section>

      {/* Right Rail: Recent Played + Queue / Account Sync */}
      <aside aria-label="Recent played and queue" className="flex min-h-0 flex-col gap-3.5 pb-24">
        {/* Recent Played Glass Panel */}
        <section
          aria-label="Recent Played"
          className="spatial-glass-panel home-recent-panel flex min-h-0 flex-1 flex-col p-4.5"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="m-0 text-[15px] font-bold tracking-[-0.2px] text-am-text">
              Recent Played
            </h2>
            {recentlyPlayed.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllRecent((prev) => !prev)}
                className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold text-am-text-secondary transition-colors hover:text-am-text"
              >
                {showAllRecent ? 'Show Less' : 'See All'}
              </button>
            )}
          </div>

          {recentlyPlayed.length > 0 ? (
            <div className="sidebar-scroll flex-1 space-y-1.5 overflow-y-auto pr-0.5">
              {visibleRecent.map((song, index) => {
                const { title } = parseTrackTitle(song.title);
                const liked = isLiked(song.id);
                const itemKey = `rp-${song.id}-${index}`;
                return (
                  <div
                    key={itemKey}
                    className="group flex items-center gap-2.5 rounded-xl p-1.5 transition-colors hover:bg-zinc-900/[0.05]"
                  >
                    <button
                      type="button"
                      onClick={() => handlePlayFromList(recentlyPlayed, index, song)}
                      aria-label={`Play ${title}`}
                      className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-lg border-0 bg-zinc-200 p-0"
                    >
                      {song.thumbnailUrl ? (
                        <img
                          src={song.thumbnailUrl}
                          alt={title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-am-text-secondary">
                          <i className="bi bi-music-note text-[14px]" aria-hidden="true" />
                        </div>
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handlePlayFromList(recentlyPlayed, index, song)}
                        className="block w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[13px] font-medium text-am-text"
                        title={title}
                      >
                        {title}
                      </button>
                      <ChannelLink
                        name={song.artist}
                        channelId={song.channelId}
                        trackId={song.id}
                        onOpenChannel={onOpenChannel}
                        className="block text-[11.5px] text-am-text-secondary"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleLike(song)}
                      aria-label={liked ? `Unlike ${title}` : `Like ${title}`}
                      aria-pressed={liked}
                      className={`grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent transition-colors hover:bg-zinc-900/[0.08] ${
                        liked ? 'text-am-text' : 'text-zinc-400 hover:text-am-text'
                      }`}
                    >
                      <i className={`bi ${liked ? 'bi-heart-fill' : 'bi-heart'} text-[12.5px]`} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-900/12 bg-zinc-900/[0.02] p-4 text-center">
              <i className="bi bi-clock-history mb-2 text-2xl text-zinc-400" aria-hidden="true" />
              <p className="m-0 text-[12.5px] text-am-text-secondary">
                Songs you listen to will appear right here.
              </p>
            </div>
          )}
        </section>

        {/* Bottom Right Slot: Google Sync Card (Guest) or Up Next Queue (Authenticated) */}
        {!isAuthenticated ? (
          <section
            aria-label="Sync your library"
            className="relative overflow-hidden rounded-3xl border border-zinc-900/10 bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-700 p-5 text-white shadow-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white">
                <i className="bi bi-cloud-check text-[15px]" aria-hidden="true" />
              </span>
              <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-white/85 uppercase">
                Cloud Sync
              </span>
            </div>
            <h3 className="mt-3 mb-1 text-[16px] font-bold text-white">Sync Your Library</h3>
            <p className="m-0 text-[12px] leading-relaxed text-white/75">
              Save liked songs, custom playlists & recent history across sessions.
            </p>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-white px-4 py-2 text-[12.5px] font-semibold text-zinc-900 transition-transform hover:scale-[1.02]"
            >
              <i className="bi bi-google text-zinc-900" aria-hidden="true" />
              <span>Sign in with Google</span>
            </button>
          </section>
        ) : (
          <section
            aria-label="Up Next Queue"
            className="spatial-glass-panel flex flex-col gap-2.5 p-4.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="m-0 text-[14px] font-bold text-am-text">Up Next</h3>
              <button
                type="button"
                onClick={toggleQueue}
                className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold text-am-text-secondary transition-colors hover:text-am-text"
              >
                Open Queue ({queue.length})
              </button>
            </div>

            {queue.length > 0 ? (
              <div className="space-y-1">
                {queue.slice(0, 3).map((track, idx) => {
                  const { title } = parseTrackTitle(track.title);
                  const isCurrentQueued = currentTrack?.id === track.id;
                  return (
                    <div
                      key={`q-mini-${track.id}-${idx}`}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors ${
                        isCurrentQueued ? 'bg-zinc-900/[0.08]' : 'bg-transparent hover:bg-zinc-900/[0.05]'
                      }`}
                    >
                      <span className="w-4 shrink-0 text-center text-[11px] font-semibold text-zinc-400 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => playQueueItem(idx)}
                          className={`block w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[12.5px] ${
                            isCurrentQueued ? 'font-semibold text-am-text' : 'font-medium text-am-text'
                          }`}
                        >
                          {title}
                        </button>
                        <ChannelLink
                          name={track.artist}
                          channelId={track.channelId}
                          trackId={track.id}
                          onOpenChannel={onOpenChannel}
                          className="block text-[11px] text-am-text-secondary"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="m-0 text-[12px] text-am-text-secondary">
                Play any track or playlist to build your live Up Next queue.
              </p>
            )}
          </section>
        )}
      </aside>

      {/* Fixed-anchor TrackActionMenu */}
      {activeMenu && (
        <div style={activeMenu.position} className="fixed z-[150]">
          <TrackActionMenu
            song={activeMenu.song}
            playlistFolders={playlistFolders}
            isLiked={isLiked}
            toggleLike={toggleLike}
            isQueued={isQueued}
            toggleSongInQueue={toggleSongInQueue}
            onAddToPlaylist={addSongToPlaylist}
            onClose={() => setActiveMenu(null)}
            closeOnMouseLeave
          />
        </div>
      )}
    </main>
  );
};

export default MainContent;
