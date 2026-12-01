import { useCallback, useEffect, useState } from 'react';
import { API_BASE_URL } from '../lib/api';
import { useQueue } from '../playback/QueueContext';
import { useLiked } from '../playback/LikedContext';
import { usePlayback } from '../playback/playBack';
import { usePlaylists } from '../playback/PlaylistsContext';
import { formatDuration, formatSubscriberCount, formatViewCount } from '../search/resultFilter';
import TrackActionMenu from './TrackActionMenu';
import ChannelLink from './ChannelLink';

const ArtistChannelPanel = ({
  artistChannel,
  activeTab: controlledTab,
  selectedPlaylistMeta: controlledPlaylistMeta,
  onChangeTab,
  onSelectPlaylist,
  onBackFromPlaylist,
  onBack,
  onShowInfo,
  onOpenChannel,
  backLabel = 'Back',
}) => {
  const { addToQueue, toggleSongInQueue, isQueued } = useQueue();
  const { isLiked, toggleLike, isArtistLiked, toggleLikeArtist } = useLiked();
  const { currentTrack, isPlaying, togglePlayPause, startSleepTimer } = usePlayback();
  const { folders: playlistFolders, addSongToFolder } = usePlaylists();

  const [internalTab, setInternalTab] = useState('songs');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = onChangeTab || setInternalTab;

  const channelRequestKey =
    artistChannel?.id ||
    (artistChannel?.trackId ? `track:${artistChannel.trackId}` : null) ||
    (artistChannel?.name ? `name:${artistChannel.name}` : null);

  const [channelState, setChannelState] = useState({
    requestKey: null,
    status: 'loading',
    channel: null,
    tracks: [],
    playlists: [],
    error: null,
  });
  const [internalPlaylistMeta, setInternalPlaylistMeta] = useState(null);
  const selectedPlaylistMeta =
    controlledPlaylistMeta !== undefined ? controlledPlaylistMeta : internalPlaylistMeta;
  const [playlistState, setPlaylistState] = useState({
    playlistId: null,
    status: 'idle',
    tracks: [],
    error: null,
  });
  const [openMenuId, setOpenMenuId] = useState(null);

  useEffect(() => {
    if (!channelRequestKey) return undefined;

    const controller = new AbortController();
    let url;
    if (artistChannel?.id) {
      const params = new URLSearchParams();
      if (artistChannel.uploadsPlaylistId) {
        params.set('uploadsId', artistChannel.uploadsPlaylistId);
      }
      const qs = params.toString();
      url = `${API_BASE_URL}/api/channels/${encodeURIComponent(artistChannel.id)}${qs ? `?${qs}` : ''}`;
    } else {
      const params = new URLSearchParams();
      if (artistChannel?.trackId) params.set('videoId', artistChannel.trackId);
      if (artistChannel?.name) params.set('name', artistChannel.name);
      url = `${API_BASE_URL}/api/channels/resolve?${params.toString()}`;
    }

    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load artist channel (${res.status})`);
        return res.json();
      })
      .then((data) => {
        setChannelState({
          requestKey: channelRequestKey,
          status: 'ready',
          channel: data?.channel || null,
          tracks: Array.isArray(data?.tracks) ? data.tracks : [],
          playlists: Array.isArray(data?.playlists) ? data.playlists : [],
          error: null,
        });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setChannelState({
          requestKey: channelRequestKey,
          status: 'error',
          channel: null,
          tracks: [],
          playlists: [],
          error: err.message || 'Failed to load artist channel',
        });
      });

    return () => controller.abort();
  }, [
    channelRequestKey,
    artistChannel?.id,
    artistChannel?.uploadsPlaylistId,
    artistChannel?.trackId,
    artistChannel?.name,
  ]);

  useEffect(() => {
    const playlistId = selectedPlaylistMeta?.id;
    if (!playlistId) return undefined;

    const controller = new AbortController();
    fetch(`${API_BASE_URL}/api/youtube-playlists/${encodeURIComponent(playlistId)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load playlist (${res.status})`);
        return res.json();
      })
      .then((data) => {
        setPlaylistState({
          playlistId,
          status: 'ready',
          tracks: Array.isArray(data?.tracks) ? data.tracks : [],
          error: null,
        });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setPlaylistState({
          playlistId,
          status: 'error',
          tracks: [],
          error: err.message || 'Failed to load playlist tracks',
        });
      });

    return () => controller.abort();
  }, [selectedPlaylistMeta?.id]);

  const closePlaylist = useCallback(() => {
    if (onBackFromPlaylist) {
      onBackFromPlaylist();
    } else {
      setInternalPlaylistMeta(null);
    }
  }, [onBackFromPlaylist]);

  useEffect(() => {
    const closeMenus = () => setOpenMenuId(null);
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (openMenuId) {
          setOpenMenuId(null);
        } else if (selectedPlaylistMeta) {
          closePlaylist();
        } else {
          onBack();
        }
      }
    };
    document.addEventListener('click', closeMenus);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', closeMenus);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId, selectedPlaylistMeta, closePlaylist, onBack]);

  const isLoading = channelState.requestKey !== channelRequestKey || channelState.status === 'loading';
  const resolvedChannel =
    (channelState.requestKey === channelRequestKey && channelState.channel) || artistChannel;
  const artistLiked = Boolean(resolvedChannel?.id && isArtistLiked(resolvedChannel.id));
  const tracks = channelState.requestKey === channelRequestKey ? channelState.tracks : [];
  const playlists = channelState.requestKey === channelRequestKey ? channelState.playlists : [];
  const loadError = channelState.requestKey === channelRequestKey ? channelState.error : null;

  const selectedPlaylist = selectedPlaylistMeta
    ? {
        playlist: selectedPlaylistMeta,
        isLoading:
          playlistState.playlistId !== selectedPlaylistMeta.id ||
          playlistState.status === 'loading',
        tracks:
          playlistState.playlistId === selectedPlaylistMeta.id ? playlistState.tracks : [],
        error:
          playlistState.playlistId === selectedPlaylistMeta.id ? playlistState.error : null,
      }
    : null;

  const openPlaylist = (playlist) => {
    setOpenMenuId(null);
    if (onSelectPlaylist) {
      onSelectPlaylist(playlist);
    } else {
      setInternalPlaylistMeta(playlist);
    }
  };

  const handleAddToPlaylist = (folderId, song) => {
    addSongToFolder(folderId, song);
    setOpenMenuId(null);
  };

  const renderTrackList = (list, keyPrefix) => (
    <div className="flex flex-col gap-0.5">
      {list.map((item, index) => {
        const menuKey = `${keyPrefix}-${item.id || index}`;
        const isMenuOpen = openMenuId === menuKey;
        const liked = isLiked(item.id);
        const isCurrentRow = currentTrack?.id === item.id;
        return (
          <div
            key={menuKey}
            role="button"
            tabIndex={0}
            onClick={() => (isCurrentRow ? togglePlayPause() : addToQueue(list, index))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (isCurrentRow) {
                  togglePlayPause();
                } else {
                  addToQueue(list, index);
                }
              }
            }}
            className={`group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 transition-colors ${
              isCurrentRow ? 'bg-white/10' : 'hover:bg-white/[0.07]'
            }`}
          >
            <span className="w-5 shrink-0 text-center font-mono text-[12px] text-[#b3b3b3] tabular-nums">
              {index + 1}
            </span>

            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[#282828]">
              {item.thumbnailUrl ? (
                <img
                  src={item.thumbnailUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-[#b3b3b3]">
                  <i className="bi bi-music-note" aria-hidden="true" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center bg-black/55 text-[16px] text-white opacity-0 transition-opacity group-hover:opacity-100"
              >
                <i className={`bi ${isCurrentRow && isPlaying ? 'bi-pause-fill' : 'bi-play-fill'}`} />
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-center text-left">
              <div className={`truncate text-[14px] font-semibold ${isCurrentRow ? 'text-[#1db954]' : 'text-white'}`}>
                {item.title}
              </div>
              <div className="flex min-w-0 items-center gap-1.5 truncate text-[12.5px] text-[#b3b3b3]">
                <ChannelLink
                  name={item.artist}
                  channelId={item.channelId}
                  trackId={item.id}
                  onOpenChannel={onOpenChannel}
                  className="hover:text-white"
                />
                {item.viewCount > 0 && (
                  <span className="shrink-0 text-[#727272]">• {formatViewCount(item.viewCount)}</span>
                )}
              </div>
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
                <i className={liked ? 'bi bi-heart-fill text-[14px]' : 'bi bi-heart text-[14px]'} aria-hidden="true" />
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
                    setOpenMenuId(isMenuOpen ? null : menuKey);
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
                    onAddToPlaylist={handleAddToPlaylist}
                    onClose={() => setOpenMenuId(null)}
                    onStartSleepTimer={startSleepTimer}
                    onShowInfo={onShowInfo}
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
  );

  return (
    <div className="w-full min-w-0 rounded-xl border border-white/10 bg-[#181818] p-4 sm:p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#242424] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#333333]"
          >
            <i className="bi bi-arrow-left" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
          {resolvedChannel?.thumbnailUrl && (
            <img
              src={resolvedChannel.thumbnailUrl}
              alt={resolvedChannel.name}
              referrerPolicy="no-referrer"
              className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#1db954]/50"
            />
          )}
          <div className="min-w-0">
            <h2 className="m-0 truncate text-[22px] font-extrabold text-white">
              {resolvedChannel?.name || 'Artist'}
            </h2>
            {resolvedChannel?.subscriberCount > 0 && (
              <span className="block text-[12px] text-[#b3b3b3]">
                {formatSubscriberCount(resolvedChannel.subscriberCount)}
              </span>
            )}
          </div>
          {resolvedChannel?.id && (
            <button
              type="button"
              onClick={() => toggleLikeArtist(resolvedChannel)}
              aria-pressed={artistLiked}
              aria-label={artistLiked ? `Unlike ${resolvedChannel.name}` : `Like ${resolvedChannel.name}`}
              title={artistLiked ? 'Remove from Liked Artists' : 'Save to Liked Artists'}
              className={`ml-1 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-all ${
                artistLiked
                  ? 'border border-[#1db954]/50 bg-[#1db954]/15 text-[#1db954] hover:bg-[#1db954]/25'
                  : 'border border-white/15 bg-[#242424] text-white hover:border-white/35 hover:bg-[#333333]'
              }`}
            >
              <i className={`bi ${artistLiked ? 'bi-heart-fill' : 'bi-heart'}`} aria-hidden="true" />
              <span>{artistLiked ? 'Liked' : 'Like'}</span>
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Artist channel categories"
          className="inline-flex rounded-full bg-[#242424] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'songs'}
            onClick={() => setActiveTab('songs')}
            className={`cursor-pointer rounded-full border-0 px-4 py-1.5 text-[12.5px] font-bold transition-colors ${
              activeTab === 'songs'
                ? 'bg-white text-black'
                : 'bg-transparent text-[#b3b3b3] hover:text-white'
            }`}
          >
            Songs{!isLoading ? ` (${tracks.length})` : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'playlists'}
            onClick={() => setActiveTab('playlists')}
            className={`cursor-pointer rounded-full border-0 px-4 py-1.5 text-[12.5px] font-bold transition-colors ${
              activeTab === 'playlists'
                ? 'bg-white text-black'
                : 'bg-transparent text-[#b3b3b3] hover:text-white'
            }`}
          >
            Playlists{!isLoading ? ` (${playlists.length})` : ''}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex min-h-[240px] flex-col items-center justify-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-white/15 border-t-[#1db954]" />
          <span className="text-[13.5px] text-[#b3b3b3]">
            Loading {artistChannel.name} channel...
          </span>
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-white/10 bg-[#121212] p-8 text-center">
          <p className="m-0 mb-4 text-[14px] text-[#b3b3b3]">{loadError}</p>
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer rounded-full border-0 bg-[#1db954] px-5 py-2 text-[13px] font-bold text-black"
          >
            Back to results
          </button>
        </div>
      ) : activeTab === 'songs' ? (
        tracks.length > 0 ? (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#b3b3b3]">
                {tracks.length} {tracks.length === 1 ? 'song' : 'songs'} on channel
              </span>
              <button
                type="button"
                onClick={() => addToQueue(tracks, 0)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#1db954] px-4 py-1.5 text-[13px] font-bold text-black transition-transform hover:scale-105 hover:bg-[#1ed760]"
              >
                <i className="bi bi-play-fill text-[17px]" aria-hidden="true" />
                <span>Play All</span>
              </button>
            </div>
            {renderTrackList(tracks, 'ch-song')}
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-[#121212] p-8 text-center text-[14px] text-[#b3b3b3]">
            No songs found on this channel.
          </div>
        )
      ) : selectedPlaylist ? (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={closePlaylist}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#242424] px-3 py-1 text-[12.5px] font-semibold text-white hover:bg-[#333333]"
              >
                <i className="bi bi-arrow-left" aria-hidden="true" />
                <span>Playlists</span>
              </button>
              <h3 className="m-0 truncate text-[18px] font-bold text-white">
                {selectedPlaylist.playlist.title}
              </h3>
            </div>

            {selectedPlaylist.tracks.length > 0 && (
              <button
                type="button"
                onClick={() => addToQueue(selectedPlaylist.tracks, 0)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#1db954] px-4 py-1.5 text-[13px] font-bold text-black transition-transform hover:scale-105"
              >
                <i className="bi bi-play-fill text-[17px]" aria-hidden="true" />
                <span>Play All</span>
              </button>
            )}
          </div>

          {selectedPlaylist.isLoading ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/15 border-t-[#1db954]" />
              <span className="text-[13px] text-[#b3b3b3]">Loading playlist tracks...</span>
            </div>
          ) : selectedPlaylist.error ? (
            <div className="rounded-xl border border-white/10 bg-[#121212] p-6 text-center text-[14px] text-[#b3b3b3]">
              {selectedPlaylist.error}
            </div>
          ) : selectedPlaylist.tracks.length > 0 ? (
            renderTrackList(selectedPlaylist.tracks, 'ch-pl')
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#121212] p-8 text-center text-[14px] text-[#b3b3b3]">
              This playlist has no playable tracks.
            </div>
          )}
        </div>
      ) : playlists.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-4">
          {playlists.map((pl) => (
            <button
              type="button"
              key={pl.id}
              onClick={() => openPlaylist(pl)}
              className="group flex cursor-pointer flex-col rounded-xl border border-white/10 bg-[#121212] p-3 text-left transition-colors hover:bg-[#242424]"
            >
              <div className="relative mb-3 aspect-video w-full overflow-hidden rounded-lg bg-[#282828]">
                {pl.thumbnailUrl ? (
                  <img
                    src={pl.thumbnailUrl}
                    alt={pl.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center text-[24px] text-[#b3b3b3]">
                    <i className="bi bi-collection-play" aria-hidden="true" />
                  </div>
                )}
                <div className="absolute right-2 bottom-2 rounded bg-black/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                  {pl.itemCount} {pl.itemCount === 1 ? 'track' : 'tracks'}
                </div>
              </div>
              <span className="truncate text-[14px] font-bold text-white group-hover:text-[#1db954]" title={pl.title}>
                {pl.title}
              </span>
              <span className="mt-0.5 text-[12px] text-[#b3b3b3]">Channel Playlist</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-[#121212] p-8 text-center text-[14px] text-[#b3b3b3]">
          No public playlists found on this channel.
        </div>
      )}
    </div>
  );
};

export default ArtistChannelPanel;
