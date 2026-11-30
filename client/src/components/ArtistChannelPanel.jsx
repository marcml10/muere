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
  const { isLiked, toggleLike } = useLiked();
  const { startSleepTimer } = usePlayback();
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
    <div className="flex flex-col">
      {list.map((item, index) => {
        const menuKey = `${keyPrefix}-${item.id || index}`;
        const isMenuOpen = openMenuId === menuKey;
        const liked = isLiked(item.id);
        return (
          <div
            key={menuKey}
            role="button"
            tabIndex={0}
            onClick={() => addToQueue(list, index)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                addToQueue(list, index);
              }
            }}
            className="group flex cursor-pointer items-center gap-4 rounded-lg px-4 py-2 transition-colors duration-200 hover:bg-zinc-900/[0.05]"
          >
            <div className="relative h-10 w-[72px] shrink-0 overflow-hidden rounded bg-zinc-200">
              {item.thumbnailUrl ? (
                <img
                  src={item.thumbnailUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded object-cover"
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-am-text-secondary">
                  <i className="bi bi-music-note" aria-hidden="true" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="song-play-icon absolute inset-0 flex items-center justify-center rounded bg-black/50 text-[16px] text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100"
              >
                <i className="bi bi-play-fill" />
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-center text-left">
              <div className="truncate text-[16px] font-medium text-am-text">{item.title}</div>
              <div className="flex min-w-0 items-center gap-1 truncate text-[13px] text-am-text-secondary">
                <ChannelLink
                  name={item.artist}
                  channelId={item.channelId}
                  trackId={item.id}
                  onOpenChannel={onOpenChannel}
                />
                {item.viewCount > 0 && (
                  <span className="shrink-0">• {formatViewCount(item.viewCount)}</span>
                )}
              </div>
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
                    setOpenMenuId(isMenuOpen ? null : menuKey);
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
                    onAddToPlaylist={handleAddToPlaylist}
                    onClose={() => setOpenMenuId(null)}
                    onStartSleepTimer={startSleepTimer}
                    onShowInfo={onShowInfo}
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
  );

  return (
    <div className="w-full min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-zinc-900/12 bg-zinc-900/[0.04] px-3.5 py-1.5 text-[13px] font-medium text-am-text transition-colors hover:bg-zinc-900/[0.08]"
          >
            <i className="bi bi-arrow-left" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
          {resolvedChannel?.thumbnailUrl && (
            <img
              src={resolvedChannel.thumbnailUrl}
              alt={resolvedChannel.name}
              referrerPolicy="no-referrer"
              className="h-10 w-10 shrink-0 rounded-full object-cover shadow-[0_4px_12px_rgba(24,24,27,0.14)]"
            />
          )}
          <div className="min-w-0">
            <h2 className="m-0 truncate border-b-0 pb-0 text-left text-[22px] font-bold text-am-text">
              {resolvedChannel?.name || 'Channel'}
            </h2>
            {resolvedChannel?.subscriberCount > 0 && (
              <span className="block text-left text-[12px] text-am-text-secondary">
                {formatSubscriberCount(resolvedChannel.subscriberCount)}
              </span>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Artist channel categories"
          className="inline-flex rounded-full border border-zinc-900/10 bg-am-surface p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'songs'}
            onClick={() => {
              setActiveTab('songs');
            }}
            className={`cursor-pointer rounded-full border-0 px-4 py-1.5 text-[13px] font-semibold transition-colors ${
              activeTab === 'songs'
                ? 'bg-am-accent text-white'
                : 'bg-transparent text-am-text-secondary hover:text-am-text'
            }`}
          >
            Songs (Videos){!isLoading ? ` (${tracks.length})` : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'playlists'}
            onClick={() => setActiveTab('playlists')}
            className={`cursor-pointer rounded-full border-0 px-4 py-1.5 text-[13px] font-semibold transition-colors ${
              activeTab === 'playlists'
                ? 'bg-am-accent text-white'
                : 'bg-transparent text-am-text-secondary hover:text-am-text'
            }`}
          >
            Playlists{!isLoading ? ` (${playlists.length})` : ''}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-zinc-900/15 border-t-zinc-900" />
          <span className="text-[14px] text-am-text-secondary">
            Loading {artistChannel.name} channel...
          </span>
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-am-border bg-am-surface p-8 text-center">
          <p className="m-0 mb-3 text-[14px] text-am-text-secondary">{loadError}</p>
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer rounded-full border-0 bg-am-accent px-4 py-2 text-[13px] font-semibold text-white"
          >
            Back to results
          </button>
        </div>
      ) : activeTab === 'songs' ? (
        tracks.length > 0 ? (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] text-am-text-secondary">
                {tracks.length} {tracks.length === 1 ? 'song' : 'songs'} on channel
              </span>
              <button
                type="button"
                onClick={() => addToQueue(tracks, 0)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-am-accent px-4 py-1.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                <i className="bi bi-play-fill text-[16px]" aria-hidden="true" /> Play All
              </button>
            </div>
            {renderTrackList(tracks, 'ch-song')}
          </div>
        ) : (
          <div className="rounded-xl border border-am-border bg-am-surface/80 p-8 text-center text-[14px] text-am-text-secondary">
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
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-900/12 bg-zinc-900/[0.04] px-3 py-1 text-[13px] font-medium text-am-text hover:bg-zinc-900/[0.08]"
              >
                <i className="bi bi-arrow-left" aria-hidden="true" />
                <span>Playlists</span>
              </button>
              <h3 className="m-0 truncate text-[18px] font-semibold text-am-text">
                {selectedPlaylist.playlist.title}
              </h3>
            </div>

            {selectedPlaylist.tracks.length > 0 && (
              <button
                type="button"
                onClick={() => addToQueue(selectedPlaylist.tracks, 0)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-am-accent px-4 py-1.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                <i className="bi bi-play-fill text-[16px]" aria-hidden="true" /> Play All
              </button>
            )}
          </div>

          {selectedPlaylist.isLoading ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-zinc-900/15 border-t-zinc-900" />
              <span className="text-[13px] text-am-text-secondary">Loading playlist tracks...</span>
            </div>
          ) : selectedPlaylist.error ? (
            <div className="rounded-xl border border-am-border bg-am-surface p-6 text-center text-[14px] text-am-text-secondary">
              {selectedPlaylist.error}
            </div>
          ) : selectedPlaylist.tracks.length > 0 ? (
            renderTrackList(selectedPlaylist.tracks, 'ch-pl')
          ) : (
            <div className="rounded-xl border border-am-border bg-am-surface/80 p-8 text-center text-[14px] text-am-text-secondary">
              This playlist has no playable tracks.
            </div>
          )}
        </div>
      ) : playlists.length > 0 ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
          {playlists.map((pl) => (
            <button
              type="button"
              key={pl.id}
              onClick={() => openPlaylist(pl)}
              className="group flex cursor-pointer flex-col rounded-xl border border-zinc-900/10 bg-am-surface p-3 text-left transition-all hover:border-zinc-900/20 hover:bg-am-surface-elevated"
            >
              <div className="relative mb-3 aspect-video w-full overflow-hidden rounded-lg bg-zinc-200">
                {pl.thumbnailUrl ? (
                  <img
                    src={pl.thumbnailUrl}
                    alt={pl.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center text-[24px] text-am-text-secondary">
                    <i className="bi bi-collection-play" aria-hidden="true" />
                  </div>
                )}
                <div className="absolute right-2 bottom-2 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {pl.itemCount} {pl.itemCount === 1 ? 'track' : 'tracks'}
                </div>
              </div>
              <span className="truncate text-[15px] font-medium text-am-text" title={pl.title}>
                {pl.title}
              </span>
              <span className="mt-0.5 text-[12px] text-am-text-secondary">Channel Playlist</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-am-border bg-am-surface/60 p-8 text-center text-[14px] text-am-text-secondary">
          No public playlists found on this channel.
        </div>
      )}
    </div>
  );
};

export default ArtistChannelPanel;
