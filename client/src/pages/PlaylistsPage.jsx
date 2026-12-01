import { useMemo, useState } from 'react';
import { useQueue } from '../playback/QueueContext';
import { useLiked } from '../playback/LikedContext';
import { usePlayback } from '../playback/playBack';
import { usePlaylists } from '../playback/PlaylistsContext';
import TrackRow from '../components/TrackRow';
import PageBackButton from '../components/PageBackButton';

const LIKED_FOLDER_ID = '__liked_songs__';

const PlaylistsPage = ({
  selectedFolderId: controlledFolderId,
  onSelectFolder,
  onOpenChannel,
  onBack,
  canGoBack = true,
} = {}) => {
  const {
    folders,
    createFolder: createPlaylistFolder,
    deleteFolder: removePlaylistFolder,
    removeSongFromFolder,
  } = usePlaylists();
  const [isCreating, setIsCreating] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [filterText, setFilterText] = useState('');
  const [internalFolderId, setInternalFolderId] = useState(null);
  const selectedFolderId =
    controlledFolderId !== undefined ? controlledFolderId : internalFolderId;
  const setSelectedFolderId = onSelectFolder || setInternalFolderId;
  const { addToQueue } = useQueue();
  const { likedSongs, toggleLike, isLiked } = useLiked();
  const { currentTrack, isPlaying, togglePlayPause } = usePlayback();

  const createFolder = (event) => {
    event.preventDefault();
    const created = createPlaylistFolder(folderName);
    if (!created) return;
    setFolderName('');
    setIsCreating(false);
    setSelectedFolderId(created.id);
  };

  const deleteFolder = (folderId) => {
    if (selectedFolderId === folderId) {
      if (onSelectFolder) {
        onSelectFolder(null, { replace: true });
      } else {
        setInternalFolderId(null);
      }
    }
    removePlaylistFolder(folderId);
  };

  const likedFolder = {
    id: LIKED_FOLDER_ID,
    name: 'Liked Songs',
    isSpecial: true,
    songs: likedSongs || [],
  };

  const allFolders = [likedFolder, ...folders];
  const selectedFolder = selectedFolderId
    ? allFolders.find((entry) => entry.id === selectedFolderId)
    : null;

  const filteredFolderSongs = useMemo(() => {
    if (!selectedFolder) return [];
    const songs = Array.isArray(selectedFolder.songs) ? selectedFolder.songs : [];
    const q = filterText.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(
      (song) =>
        String(song.title || '').toLowerCase().includes(q) ||
        String(song.artist || '').toLowerCase().includes(q)
    );
  }, [selectedFolder, filterText]);

  return (
    <main className="main-content">
      {/* Top Sticky-style Header */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <PageBackButton onBack={onBack} disabled={!canGoBack} compact />
          <div>
            <h1 className="m-0 text-[26px] font-extrabold tracking-tight text-white sm:text-[32px]">
              Playlists
            </h1>
            <p className="mt-0.5 mb-0 text-[13px] text-[#b3b3b3]">
              {folders.length} custom {folders.length === 1 ? 'playlist' : 'playlists'} · Organize your collection
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsCreating(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-[#1db954] px-4 py-2 text-[13px] font-bold text-black shadow-[0_4px_16px_rgba(29,185,84,0.3)] transition-transform hover:scale-105 hover:bg-[#1ed760]"
        >
          <i className="bi bi-plus-lg" aria-hidden="true" />
          <span>Create Playlist</span>
        </button>
      </header>

      {isCreating && (
        <form
          onSubmit={createFolder}
          className="mb-6 flex max-w-[540px] flex-wrap items-center gap-2.5 rounded-xl border border-white/10 bg-[#181818] p-3.5"
        >
          <input
            autoFocus
            aria-label="Playlist name"
            placeholder="Playlist name..."
            value={folderName}
            onChange={(event) => setFolderName(event.target.value)}
            className="min-w-[180px] flex-1 rounded-lg border border-white/10 bg-[#242424] px-3.5 py-2 text-[13.5px] text-white placeholder-[#727272] outline-none focus:border-[#1db954]"
          />
          <button
            type="submit"
            disabled={!folderName.trim()}
            className="cursor-pointer rounded-full border-0 bg-[#1db954] px-4 py-2 text-[13px] font-bold text-black transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-45"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => {
              setIsCreating(false);
              setFolderName('');
            }}
            className="cursor-pointer rounded-full border border-white/15 bg-transparent px-3.5 py-2 text-[13px] font-semibold text-[#b3b3b3] hover:text-white"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Spotify Playlist Cards Grid */}
      <section aria-label="Playlist folders">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {allFolders.map((folder) => {
            const isSelected = selectedFolderId === folder.id;
            const songs = Array.isArray(folder.songs) ? folder.songs : [];
            const cover = songs[0]?.thumbnailUrl;

            return (
              <div
                key={folder.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => {
                  setFilterText('');
                  setSelectedFolderId(isSelected ? null : folder.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFilterText('');
                    setSelectedFolderId(isSelected ? null : folder.id);
                  }
                }}
                className={`sp-card group relative flex cursor-pointer flex-col p-3.5 text-left ${
                  isSelected
                    ? 'bg-[#282828]! ring-1 ring-[#1db954]/60'
                    : ''
                }`}
              >
                <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-lg bg-[#242424] shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
                  {folder.isSpecial ? (
                    <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#450af5] via-[#2d2586] to-[#1db954]">
                      <i className="bi bi-heart-fill text-[40px] text-white" aria-hidden="true" />
                    </div>
                  ) : cover ? (
                    <img
                      src={cover}
                      alt={folder.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[#727272]">
                      <i className="bi bi-music-note-list text-[38px]" aria-hidden="true" />
                    </div>
                  )}

                  {!folder.isSpecial && (
                    <button
                      type="button"
                      aria-label={`Delete ${folder.name}`}
                      title="Delete playlist"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteFolder(folder.id);
                      }}
                      className="absolute top-2 right-2 grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-black/75 text-[#b3b3b3] opacity-0 backdrop-blur-md transition-all group-hover:opacity-100 hover:bg-black hover:text-[#ff767b]"
                    >
                      <i className="bi bi-trash text-[13px]" aria-hidden="true" />
                    </button>
                  )}

                  {songs.length > 0 && (
                    <button
                      type="button"
                      aria-label={`Play ${folder.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        addToQueue(songs, 0);
                      }}
                      className="absolute right-2.5 bottom-2.5 grid h-11 w-11 translate-y-2 cursor-pointer place-items-center rounded-full border-0 bg-[#1db954] text-black opacity-0 shadow-[0_8px_20px_rgba(29,185,84,0.45)] transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105 hover:bg-[#1ed760]"
                    >
                      <i className="bi bi-play-fill ml-0.5 text-[22px]" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <span
                  className={`block truncate text-[14px] font-bold ${
                    isSelected ? 'text-[#1db954]' : 'text-white'
                  }`}
                  title={folder.name}
                >
                  {folder.name}
                </span>
                <span className="mt-0.5 text-[12px] text-[#b3b3b3]">
                  Playlist · {songs.length} {songs.length === 1 ? 'song' : 'songs'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Selected Playlist Detail Panel */}
        {selectedFolder && (() => {
          const songs = Array.isArray(selectedFolder.songs) ? selectedFolder.songs : [];
          const heroCover = songs[0]?.thumbnailUrl;

          return (
            <section
              aria-label={`${selectedFolder.name} songs`}
              className="mt-8 overflow-hidden rounded-xl border border-white/10 bg-[#181818]"
            >
              <div className="flex flex-col items-start gap-5 bg-gradient-to-b from-white/[0.08] to-[#181818] p-5 sm:flex-row sm:items-end sm:p-6">
                <div className="h-32 w-32 shrink-0 overflow-hidden rounded-xl bg-[#242424] shadow-[0_14px_32px_rgba(0,0,0,0.55)] sm:h-40 sm:w-40">
                  {selectedFolder.isSpecial ? (
                    <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#450af5] via-[#2d2586] to-[#1db954]">
                      <i className="bi bi-heart-fill text-[44px] text-white" aria-hidden="true" />
                    </div>
                  ) : heroCover ? (
                    <img
                      src={heroCover}
                      alt={selectedFolder.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[#727272]">
                      <i className="bi bi-music-note-list text-[44px]" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-bold tracking-widest text-[#1db954] uppercase">
                    Playlist
                  </span>
                  <h2 className="mt-1 mb-2 truncate text-[28px] font-black tracking-tight text-white sm:text-[36px]">
                    {selectedFolder.name}
                  </h2>
                  <span className="text-[13px] text-[#b3b3b3]">
                    {songs.length} {songs.length === 1 ? 'song' : 'songs'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-6">
                {songs.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => addToQueue(songs, 0)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-[#1db954] px-5 py-2.5 text-[13px] font-bold text-black shadow-[0_6px_18px_rgba(29,185,84,0.35)] transition-transform hover:scale-105 hover:bg-[#1ed760]"
                  >
                    <i className="bi bi-play-fill text-[18px]" aria-hidden="true" />
                    <span>Play All</span>
                  </button>
                ) : (
                  <div />
                )}

                {songs.length > 0 && (
                  <div className="relative w-full sm:w-56">
                    <i
                      className="bi bi-search pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[12.5px] text-[#b3b3b3]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={filterText}
                      onChange={(e) => setFilterText(e.target.value)}
                      placeholder="Filter in playlist..."
                      aria-label="Filter songs in playlist"
                      className="w-full rounded-full border border-white/10 bg-[#242424] py-1.5 pr-4 pl-9 text-[12.5px] text-white placeholder-[#727272] outline-none focus:border-white/40"
                    />
                  </div>
                )}
              </div>

              <div className="px-3 pb-5 sm:px-6">
                {songs.length > 0 ? (
                  filteredFolderSongs.length > 0 ? (
                    <div className="flex flex-col gap-0.5">
                      {filteredFolderSongs.map((song, index) => {
                        const realIndex = songs.findIndex((s) => s.id === song.id);
                        return (
                          <TrackRow
                            key={song.id || index}
                            track={song}
                            index={index}
                            isCurrent={currentTrack?.id === song.id}
                            isPlaying={isPlaying}
                            liked={isLiked(song.id)}
                            onPlay={() => addToQueue(songs, realIndex >= 0 ? realIndex : index)}
                            onTogglePause={togglePlayPause}
                            onToggleLike={toggleLike}
                            onOpenChannel={onOpenChannel}
                            onRemove={
                              !selectedFolder.isSpecial
                                ? (item) => removeSongFromFolder(selectedFolder.id, item.id)
                                : undefined
                            }
                            removeLabel="Remove from playlist"
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <p className="px-3 py-4 text-[13px] text-[#b3b3b3]">
                      No songs match &ldquo;{filterText}&rdquo;.
                    </p>
                  )
                ) : (
                  <p className="px-3 py-4 text-[13.5px] text-[#b3b3b3]">
                    {selectedFolder.isSpecial
                      ? 'No liked songs yet. Like songs anywhere in the app to see them here.'
                      : 'This playlist is empty. Add songs from the 3-dot menu on any track.'}
                  </p>
                )}
              </div>
            </section>
          );
        })()}
      </section>
    </main>
  );
};

export default PlaylistsPage;
