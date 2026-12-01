import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../playback/AuthContext';
import { usePlayback } from '../playback/playBack';
import { useQueue } from '../playback/QueueContext';
import { useHistory } from '../playback/HistoryContext';
import {
  buildDailyMix,
  getOnRepeatTracks,
  getTopArtists,
  useRecentlyPlayed,
} from '../recommendations/recommendations';
import { useLiked } from '../playback/LikedContext';
import { usePlaylists } from '../playback/PlaylistsContext';
import TrackActionMenu from './TrackActionMenu';
import TrackRow from './TrackRow';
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
  { id: 'trending', label: 'Trending Worldwide' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'playlists', label: 'Playlists' },
];

const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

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

const readSavedFavoriteArtists = (userId) => {
  try {
    const raw = JSON.parse(
      localStorage.getItem(`muer_user_profile_${userId || 'guest'}`) || 'null'
    );
    return Array.isArray(raw?.favoriteArtists) ? raw.favoriteArtists : [];
  } catch {
    return [];
  }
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
  const menuWidth = 236;
  const approxHeight = 270;
  const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
  const openUpward = rect.bottom + approxHeight > window.innerHeight - 96;
  return openUpward
    ? { left, bottom: Math.max(12, window.innerHeight - rect.top + 8) }
    : { left, top: rect.bottom + 8 };
};

const EmptyStateCard = ({ iconClass, message, ctaLabel, onAction }) => (
  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#181818] px-5 py-4">
    <div className="flex items-center gap-3 text-left">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#242424] text-[#1db954]">
        <i className={`bi ${iconClass}`} aria-hidden="true" />
      </span>
      <p className="m-0 text-[13.5px] text-[#b3b3b3]">{message}</p>
    </div>
    <button
      type="button"
      onClick={onAction}
      className="min-h-9 cursor-pointer rounded-full border-0 bg-white px-4 text-[12.5px] font-bold text-black transition-transform hover:scale-105"
    >
      {ctaLabel}
    </button>
  </div>
);

const MainContent = ({
  onNavigate,
  onOpenChannel,
  onTriggerSearch,
  onSelectFolder,
  onBack,
  canGoBack = false,
}) => {
  const { user, isAuthenticated, openLoginDialog } = useAuth();
  const { currentTrack, isPlaying, togglePlayPause, playTrack } = usePlayback();
  const { history } = useHistory();
  const {
    queue,
    playQueue,
    playQueueItem,
    toggleQueue,
    isQueued,
    toggleSongInQueue,
  } = useQueue();
  const recentlyPlayed = useRecentlyPlayed(15);
  const { likedSongs, likedArtists, isLiked, toggleLike } = useLiked();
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

  const favoriteArtists = useMemo(() => readSavedFavoriteArtists(user?.id), [user?.id]);

  const dailyMix = useMemo(
    () => buildDailyMix({ history, likedSongs, trendingTracks }),
    [history, likedSongs, trendingTracks]
  );

  const onRepeatTracks = useMemo(
    () => getOnRepeatTracks(history, likedSongs, 15),
    [history, likedSongs]
  );

  const topArtists = useMemo(
    () => getTopArtists({ history, likedSongs, trendingTracks, favoriteArtists }, 4),
    [history, likedSongs, trendingTracks, favoriteArtists]
  );

  const hasPersonalArtists = history.length > 0 || likedSongs.length > 0 || favoriteArtists.length > 0;
  const quickPlaylists = useMemo(() => {
    const items = [
      {
        id: 'quick-liked',
        label: 'Liked Songs',
        sub: `${likedSongs.length} ${likedSongs.length === 1 ? 'song' : 'songs'}`,
        type: 'liked',
        tracks: likedSongs,
        onOpen: () => onNavigate?.('liked'),
      },
    ];

    if (onRepeatTracks.length > 0) {
      items.push({
        id: 'quick-repeat',
        label: 'On Repeat',
        sub: `${onRepeatTracks.length} heavy rotation`,
        type: 'art',
        art: onRepeatTracks[0]?.thumbnailUrl,
        tracks: onRepeatTracks,
        onOpen: () => playQueue(onRepeatTracks, 0),
      });
    }

    items.push({
      id: 'quick-global',
      label: 'Global Top',
      sub: trendingTracks.length > 0 ? `${trendingTracks.length} trending` : 'Charts',
      type: 'art',
      art: trendingTracks[0]?.thumbnailUrl,
      tracks: trendingTracks,
      onOpen: () => setActiveTab('trending'),
    });

    for (const folder of playlistFolders) {
      if (items.length >= 6) break;
      items.push({
        id: `quick-pl-${folder.id}`,
        label: folder.name,
        sub: `${folder.songs?.length || 0} songs`,
        type: 'art',
        art: folder.songs?.[0]?.thumbnailUrl,
        tracks: folder.songs || [],
        onOpen: () => (onSelectFolder ? onSelectFolder(folder.id) : onNavigate?.('playlists')),
      });
    }

    return items.slice(0, 6);
  }, [likedSongs, onRepeatTracks, trendingTracks, playlistFolders, onNavigate, onSelectFolder, playQueue]);

  const visibleRecent = showAllRecent ? recentlyPlayed : recentlyPlayed.slice(0, 6);
  const activeTrackList =
    activeTab === 'trending' ? trendingTracks : activeTab === 'favorites' ? likedSongs : [];

  return (
    <main className="main-content main-content--home">
      {/* Center Spotify Workspace */}
      <section aria-label="Discover music" className="home-center-panel flex flex-col">
        {/* Ambient Emerald Top Gradient Header */}
        <div className="flex flex-col gap-5 bg-gradient-to-b from-[#1db954]/20 via-[#15241b]/45 to-[#121212] p-4 sm:p-6">
          {/* Top Utility & Search Bar */}
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <PageBackButton onBack={onBack} disabled={!canGoBack} compact />
              <form
                role="search"
                onSubmit={handleHomeSearchSubmit}
                className="relative min-w-[180px] flex-1 max-w-md"
              >
                <i
                  className="bi bi-search pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[14px] text-[#b3b3b3]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={homeQuery}
                  onChange={(e) => setHomeQuery(e.target.value)}
                  placeholder="What do you want to play?"
                  aria-label="Search music"
                  className="w-full rounded-full border border-white/10 bg-[#242424] py-2 pr-10 pl-10 text-[13.5px] font-medium text-white placeholder-[#727272] transition-colors outline-none focus:border-white/50 focus:bg-[#2a2a2a]"
                />
                {homeQuery && (
                  <button
                    type="submit"
                    aria-label="Run search"
                    className="absolute top-1/2 right-1.5 grid h-7 w-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-0 bg-[#1db954] text-black transition-transform hover:scale-105"
                  >
                    <i className="bi bi-arrow-right text-[13px]" aria-hidden="true" />
                  </button>
                )}
              </form>
            </div>

            <div className="flex items-center gap-2">
              {likedSongs.length > 0 && (
                <button
                  type="button"
                  onClick={() => playQueue(shuffleList(likedSongs), 0)}
                  title="Shuffle Liked Songs"
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-[#242424] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#2f2f2f]"
                >
                  <i className="bi bi-shuffle text-[#1db954]" aria-hidden="true" />
                  <span className="hidden sm:inline">Shuffle Liked</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate?.('profile')}
                aria-label="Open profile"
                title={user?.name || user?.email || 'Profile'}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-[#242424] pr-3 pl-1 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#2f2f2f]"
              >
                {user?.image ? (
                  <img
                    src={user.image}
                    alt={user.name || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#1db954] text-[12px] font-extrabold text-black">
                    {isAuthenticated
                      ? (user?.name || user?.email || 'U').slice(0, 1).toUpperCase()
                      : <i className="bi bi-person-fill" aria-hidden="true" />}
                  </span>
                )}
                <span className="hidden max-w-[100px] truncate sm:inline">
                  {isAuthenticated ? (user?.name || 'Profile').split(' ')[0] : 'Profile'}
                </span>
              </button>
            </div>
          </header>

          {/* Greeting + Horizontal Mood Pills */}
          <div className="flex flex-col gap-3">
            <h1 className="m-0 text-[26px] font-extrabold tracking-tight text-white sm:text-[32px]">
              {getTimeGreeting()}
            </h1>

            <div
              aria-label="Mood and genre filters"
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              <button
                type="button"
                onClick={() => setActiveTab('trending')}
                className="shrink-0 cursor-pointer rounded-full border-0 bg-white px-4 py-1.5 text-[12.5px] font-bold text-black transition-transform hover:scale-[1.02]"
              >
                All
              </button>
              {MOOD_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => onTriggerSearch?.(chip.query)}
                  title={`Search ${chip.label}`}
                  className="shrink-0 cursor-pointer rounded-full border-0 bg-[#242424] px-4 py-1.5 text-[12.5px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#333333]"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop + Mobile Spotify Quick-Access Grid */}
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
            {quickPlaylists.map((tile) => (
              <div
                key={tile.id}
                role="button"
                tabIndex={0}
                onClick={tile.onOpen}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    tile.onOpen();
                  }
                }}
                className="group relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-lg bg-[#242424] pr-3 text-left transition-colors hover:bg-[#303030]"
              >
                {tile.type === 'liked' ? (
                  <span className="grid h-12 w-12 shrink-0 place-items-center bg-gradient-to-br from-[#450af5] via-[#2d2586] to-[#1db954] text-white sm:h-14 sm:w-14">
                    <i className="bi bi-heart-fill text-[16px]" aria-hidden="true" />
                  </span>
                ) : tile.art ? (
                  <img
                    src={tile.art}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 shrink-0 object-cover sm:h-14 sm:w-14"
                  />
                ) : (
                  <span className="grid h-12 w-12 shrink-0 place-items-center bg-[#2c2c2c] text-[#b3b3b3] sm:h-14 sm:w-14">
                    <i className="bi bi-music-note-list text-[17px]" aria-hidden="true" />
                  </span>
                )}

                <div className="min-w-0 flex-1 pr-8">
                  <div className="truncate text-[13px] font-bold text-white">{tile.label}</div>
                  <div className="hidden truncate text-[11px] text-[#b3b3b3] sm:block">{tile.sub}</div>
                </div>

                {tile.tracks.length > 0 && (
                  <button
                    type="button"
                    aria-label={`Play ${tile.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      playQueue(tile.tracks, 0);
                    }}
                    className="absolute right-2.5 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-[#1db954] text-black opacity-0 shadow-[0_6px_16px_rgba(0,0,0,0.5)] transition-all group-hover:opacity-100 hover:scale-105 hover:bg-[#1ed760]"
                  >
                    <i className="bi bi-play-fill ml-0.5 text-[18px]" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* 2-Card Personalized Discovery Hero Row */}
          <section
            aria-label="Made for you and top artists"
            className="grid gap-4 md:grid-cols-2"
          >
            {/* Left Hero: Daily Mix (Made For You) */}
            <div className="sp-card group relative flex min-h-[208px] flex-col justify-between overflow-hidden p-4.5">
              <div className="flex items-start gap-4">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#242424] shadow-[0_12px_28px_rgba(0,0,0,0.55)] sm:h-28 sm:w-28">
                  {dailyMix.artworks.length >= 4 ? (
                    <div className="grid h-full w-full grid-cols-2 grid-rows-2">
                      {dailyMix.artworks.slice(0, 4).map((src, idx) => (
                        <img
                          key={`mix-art-${idx}`}
                          src={src}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ))}
                    </div>
                  ) : dailyMix.artworks[0] ? (
                    <img
                      src={dailyMix.artworks[0]}
                      alt="Daily Mix cover"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#1db954]/30 to-[#181818] text-[#1db954]">
                      <i className="bi bi-stars text-3xl" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <span className="font-mono text-[10.5px] font-bold tracking-wider text-[#1db954] uppercase">
                    {dailyMix.isPersonalized ? 'Made For You' : 'Discovery Mix'}
                  </span>
                  <h2 className="mt-1 mb-1 text-[20px] leading-tight font-extrabold text-white">
                    Daily Mix 1
                  </h2>
                  <p className="m-0 line-clamp-2 text-[12.5px] leading-snug text-[#b3b3b3]">
                    {isLoadingTrending && dailyMix.tracks.length === 0
                      ? 'Building your personalized mix...'
                      : dailyMix.artistsSummary}
                  </p>
                  <div className="mt-2 font-mono text-[11px] text-[#727272]">
                    {dailyMix.tracks.length} tracks
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                <button
                  type="button"
                  disabled={dailyMix.tracks.length === 0}
                  onClick={() => playQueue(shuffleList(dailyMix.tracks), 0)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <i className="bi bi-shuffle text-[#1db954]" aria-hidden="true" />
                  <span>Shuffle Mix</span>
                </button>

                <button
                  type="button"
                  disabled={dailyMix.tracks.length === 0}
                  onClick={() => playQueue(dailyMix.tracks, 0)}
                  aria-label="Play Daily Mix 1"
                  className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border-0 bg-[#1db954] text-black shadow-[0_8px_22px_rgba(29,185,84,0.38)] transition-all hover:scale-105 hover:bg-[#1ed760] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <i className="bi bi-play-fill ml-0.5 text-[22px]" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Right Hero: Your Top Artists + On Repeat Trigger */}
            <div className="sp-card flex min-h-[208px] flex-col justify-between p-4.5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10.5px] font-bold tracking-wider text-[#1db954] uppercase">
                    {hasPersonalArtists ? 'Your Top Artists' : 'Trending Artists'}
                  </span>
                  <h2 className="mt-0.5 mb-0 text-[18px] font-extrabold text-white">
                    {hasPersonalArtists ? 'Artists in rotation' : 'Explore popular artists'}
                  </h2>
                </div>

                {onRepeatTracks.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => playQueue(onRepeatTracks, 0)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#242424] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1db954] hover:text-black"
                  >
                    <i className="bi bi-arrow-repeat" aria-hidden="true" />
                    <span>Play On Repeat</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate?.('profile')}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-transparent px-3 py-1 text-[11.5px] font-semibold text-[#b3b3b3] transition-colors hover:text-white"
                  >
                    <span>Set favorites</span>
                  </button>
                )}
              </div>

              {topArtists.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {topArtists.map((artist) => (
                    <button
                      key={`top-artist-${artist.name.toLowerCase()}`}
                      type="button"
                      onClick={() =>
                        onOpenChannel?.({
                          channelId: artist.channelId,
                          name: artist.name,
                          trackId: artist.trackId,
                        })
                      }
                      className="group/artist flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#222222]/80 p-2 text-left transition-colors hover:border-[#1db954]/40 hover:bg-[#2c2c2c]"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#2e2e2e] ring-1 ring-white/10">
                        {artist.thumbnailUrl ? (
                          <img
                            src={artist.thumbnailUrl}
                            alt={artist.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-[14px] font-extrabold text-[#1db954]">
                            {artist.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-bold text-white group-hover/artist:text-[#1db954]">
                          {artist.name}
                        </div>
                        <div className="truncate text-[11px] text-[#b3b3b3]">{artist.source}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-between rounded-xl border border-dashed border-white/10 bg-[#141414] px-4 py-3">
                  <p className="m-0 text-[12.5px] text-[#b3b3b3]">
                    Play or like tracks to surface your favorite artists here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('search')}
                    className="ml-3 shrink-0 cursor-pointer rounded-full border-0 bg-[#1db954] px-3.5 py-1.5 text-[12px] font-bold text-black"
                  >
                    Search
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Tabbed Tracklist & Playlists Feed */}
        <section aria-label="Home track collections" className="flex flex-col gap-3 px-4 pb-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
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
                    className={`relative cursor-pointer border-0 bg-transparent px-0.5 pt-1 pb-2.5 text-[14px] font-bold transition-colors ${
                      selected ? 'text-white' : 'text-[#b3b3b3] hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {selected && (
                      <span
                        aria-hidden="true"
                        className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-[#1db954]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {activeTab === 'trending' && trendingTracks.length > 0 && (
              <span className="pb-2 font-mono text-[11.5px] text-[#b3b3b3]">
                Top {trendingTracks.length} global
              </span>
            )}
            {activeTab === 'favorites' && (
              <button
                type="button"
                onClick={() => onNavigate?.('liked')}
                className="cursor-pointer border-0 bg-transparent pb-2 text-[12.5px] font-semibold text-[#b3b3b3] transition-colors hover:text-[#1db954]"
              >
                Open Liked ({likedSongs.length + likedArtists.length}) →
              </button>
            )}
            {activeTab === 'playlists' && (
              <button
                type="button"
                onClick={() => onNavigate?.('playlists')}
                className="cursor-pointer border-0 bg-transparent pb-2 text-[12.5px] font-semibold text-[#b3b3b3] transition-colors hover:text-[#1db954]"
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
                      className="sp-card group flex items-center gap-3 p-3"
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
                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-[#242424] text-[#b3b3b3]">
                            <i className="bi bi-music-note-list text-lg" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[14px] font-bold text-white group-hover:text-[#1db954] transition-colors">
                            {folder.name}
                          </div>
                          <div className="truncate text-[12px] text-[#b3b3b3]">
                            {folder.songs?.length || 0} {folder.songs?.length === 1 ? 'song' : 'songs'}
                          </div>
                        </div>
                      </button>

                      {folder.songs?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => playQueue(folder.songs, 0)}
                          aria-label={`Play ${folder.name}`}
                          className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-[#1db954] text-black shadow-md transition-transform hover:scale-105 hover:bg-[#1ed760]"
                        >
                          <i className="bi bi-play-fill ml-0.5 text-[18px]" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyStateCard
                iconClass="bi-folder-plus text-[18px]"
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
                  className="h-14 animate-pulse rounded-lg bg-[#181818]"
                />
              ))}
            </div>
          ) : activeTab === 'favorites' && (likedArtists.length > 0 || activeTrackList.length > 0) ? (
            <div className="flex flex-col gap-4">
              {likedArtists.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-bold tracking-wider text-[#b3b3b3] uppercase">
                      Liked Artists
                    </span>
                    <span className="font-mono text-[11px] text-[#727272]">
                      {likedArtists.length}
                    </span>
                  </div>
                  <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1">
                    {likedArtists.map((artist) => (
                      <button
                        key={`fav-artist-${artist.id}`}
                        type="button"
                        onClick={() => onOpenChannel?.(artist)}
                        className="group flex shrink-0 cursor-pointer items-center gap-2.5 rounded-full border border-white/10 bg-[#181818] py-1.5 pr-3.5 pl-1.5 text-left transition-colors hover:border-[#1db954]/40 hover:bg-[#242424]"
                      >
                        {artist.thumbnailUrl ? (
                          <img
                            src={artist.thumbnailUrl}
                            alt={artist.name}
                            referrerPolicy="no-referrer"
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        ) : (
                          <span className="grid h-7 w-7 place-items-center rounded-full bg-[#282828] text-[12px] font-bold text-[#1db954]">
                            {(artist.name || 'A').slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span className="max-w-[140px] truncate text-[12.5px] font-semibold text-white group-hover:text-[#1db954]">
                          {artist.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTrackList.length > 0 && (
                <div className="flex flex-col gap-0.5">
                  {activeTrackList.map((song, index) => {
                    const itemKey = `${activeTab}-${song.id || index}`;
                    const isMenuOpen = activeMenu?.key === itemKey;
                    const isCurrentRow = currentTrack?.id === song.id;
                    return (
                      <TrackRow
                        key={itemKey}
                        track={song}
                        index={index}
                        isCurrent={isCurrentRow}
                        isPlaying={isPlaying}
                        liked={isLiked(song.id)}
                        onPlay={() => handlePlayFromList(activeTrackList, index, song)}
                        onTogglePause={togglePlayPause}
                        onToggleLike={toggleLike}
                        onOpenChannel={onOpenChannel}
                        isMenuOpen={isMenuOpen}
                        onOpenMenu={(e) => openMenuFromButton(e, itemKey, song)}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeTrackList.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              {activeTrackList.map((song, index) => {
                const itemKey = `${activeTab}-${song.id || index}`;
                const isMenuOpen = activeMenu?.key === itemKey;
                const isCurrentRow = currentTrack?.id === song.id;
                return (
                  <TrackRow
                    key={itemKey}
                    track={song}
                    index={index}
                    isCurrent={isCurrentRow}
                    isPlaying={isPlaying}
                    liked={isLiked(song.id)}
                    onPlay={() => handlePlayFromList(activeTrackList, index, song)}
                    onTogglePause={togglePlayPause}
                    onToggleLike={toggleLike}
                    onOpenChannel={onOpenChannel}
                    isMenuOpen={isMenuOpen}
                    onOpenMenu={(e) => openMenuFromButton(e, itemKey, song)}
                  />
                );
              })}
            </div>
          ) : (
            <EmptyStateCard
              iconClass={activeTab === 'favorites' ? 'bi-heart-fill text-[16px]' : 'bi-music-note-list text-[18px]'}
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

      {/* Right Contextual Rail: Recent Played + Up Next / Google Sync */}
      <aside aria-label="Recent played and queue" className="home-right-rail">
        <section
          aria-label="Recent Played"
          className="sp-panel flex min-h-0 flex-1 flex-col p-4"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="m-0 text-[15px] font-bold text-white">Recently Played</h2>
            {recentlyPlayed.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllRecent((prev) => !prev)}
                className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold text-[#b3b3b3] transition-colors hover:text-white"
              >
                {showAllRecent ? 'Show less' : 'See all'}
              </button>
            )}
          </div>

          {recentlyPlayed.length > 0 ? (
            <div className="sidebar-scroll flex-1 space-y-1 overflow-y-auto pr-0.5">
              {visibleRecent.map((song, index) => {
                const { title } = parseTrackTitle(song.title);
                const liked = isLiked(song.id);
                const itemKey = `rp-${song.id}-${index}`;
                const isCurrentRecent = currentTrack?.id === song.id;
                return (
                  <div
                    key={itemKey}
                    className={`group flex items-center gap-2.5 rounded-lg p-1.5 transition-colors ${
                      isCurrentRecent ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handlePlayFromList(recentlyPlayed, index, song)}
                      aria-label={`Play ${title}`}
                      className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-md border-0 bg-[#282828] p-0"
                    >
                      {song.thumbnailUrl ? (
                        <img
                          src={song.thumbnailUrl}
                          alt={title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-[#b3b3b3]">
                          <i className="bi bi-music-note text-[14px]" aria-hidden="true" />
                        </div>
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handlePlayFromList(recentlyPlayed, index, song)}
                        className={`block w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[13px] font-semibold ${
                          isCurrentRecent ? 'text-[#1db954]' : 'text-white'
                        }`}
                        title={title}
                      >
                        {title}
                      </button>
                      <ChannelLink
                        name={song.artist}
                        channelId={song.channelId}
                        trackId={song.id}
                        onOpenChannel={onOpenChannel}
                        className="block text-[11.5px] text-[#b3b3b3] hover:text-white"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleLike(song)}
                      aria-label={liked ? `Unlike ${title}` : `Like ${title}`}
                      aria-pressed={liked}
                      className={`grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent transition-colors hover:bg-white/10 ${
                        liked ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
                      }`}
                    >
                      <i className={`bi ${liked ? 'bi-heart-fill' : 'bi-heart'} text-[12.5px]`} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#181818] p-4 text-center">
              <i className="bi bi-clock-history mb-2 text-2xl text-[#727272]" aria-hidden="true" />
              <p className="m-0 text-[12.5px] text-[#b3b3b3]">
                Songs you listen to will appear right here.
              </p>
            </div>
          )}
        </section>

        {!isAuthenticated ? (
          <section
            aria-label="Sync your library"
            className="relative overflow-hidden rounded-xl border border-[#1db954]/25 bg-gradient-to-br from-[#162b1e] via-[#181818] to-[#121212] p-4.5 text-white"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#1db954]/20 text-[#1db954]">
                <i className="bi bi-cloud-check text-[16px]" aria-hidden="true" />
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#1db954] uppercase">
                Cloud Sync
              </span>
            </div>
            <h3 className="mt-3 mb-1 text-[16px] font-bold text-white">Sync Your Library</h3>
            <p className="m-0 text-[12px] leading-relaxed text-[#b3b3b3]">
              Save liked songs, custom playlists & recent history across sessions.
            </p>
            <button
              type="button"
              onClick={openLoginDialog}
              className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#1db954] px-4 py-2 text-[12.5px] font-bold text-black transition-transform hover:scale-[1.02] hover:bg-[#1ed760]"
            >
              <i className="bi bi-box-arrow-in-right" aria-hidden="true" />
              <span>Sign in to sync</span>
            </button>
          </section>
        ) : (
          <section aria-label="Up Next Queue" className="sp-panel flex flex-col gap-2.5 p-4">
            <div className="flex items-center justify-between">
              <h3 className="m-0 text-[14px] font-bold text-white">Up Next</h3>
              <button
                type="button"
                onClick={toggleQueue}
                className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold text-[#1db954] hover:underline"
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
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors ${
                        isCurrentQueued ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="w-4 shrink-0 text-center font-mono text-[11px] text-[#727272] tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => playQueueItem(idx)}
                          className={`block w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[12.5px] font-semibold ${
                            isCurrentQueued ? 'text-[#1db954]' : 'text-white'
                          }`}
                        >
                          {title}
                        </button>
                        <ChannelLink
                          name={track.artist}
                          channelId={track.channelId}
                          trackId={track.id}
                          onOpenChannel={onOpenChannel}
                          className="block text-[11px] text-[#b3b3b3] hover:text-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="m-0 text-[12px] text-[#b3b3b3]">
                Play any track or playlist to build your live Up Next queue.
              </p>
            )}
          </section>
        )}
      </aside>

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
