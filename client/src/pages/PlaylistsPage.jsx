import { useState } from 'react';
import { useQueue } from '../playback/QueueContext';
import { useLiked } from '../playback/LikedContext';
import { usePlaylists } from '../playback/PlaylistsContext';
import ChannelLink from '../components/ChannelLink';
import PageBackButton from '../components/PageBackButton';

const LIKED_FOLDER_ID = '__liked_songs__';

const formatDuration = (duration) => {
  const seconds = Number(duration);
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
};

const PlaylistsPage = ({
  selectedFolderId: controlledFolderId,
  onSelectFolder,
  onOpenChannel,
  onBack,
  canGoBack = true,
} = {}) => {
  const { folders, createFolder: createPlaylistFolder, deleteFolder: removePlaylistFolder } =
    usePlaylists();
  const [isCreating, setIsCreating] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [internalFolderId, setInternalFolderId] = useState(null);
  const selectedFolderId =
    controlledFolderId !== undefined ? controlledFolderId : internalFolderId;
  const setSelectedFolderId = onSelectFolder || setInternalFolderId;
  const { addToQueue } = useQueue();
  const { likedSongs, toggleLike, isLiked } = useLiked();

  const createFolder = (event) => {
    event.preventDefault();
    const created = createPlaylistFolder(folderName);
    if (!created) return;
    setFolderName('');
    setIsCreating(false);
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

  return (
    <main className="main-content">
      <header className="header !justify-start gap-3.5">
        <PageBackButton onBack={onBack} disabled={!canGoBack} />
        <h1>Playlists</h1>
      </header>

      <section aria-label="Playlist folders">
        <div className="mt-[18px] mb-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="m-0 text-[22px] text-am-text">Your folders</h2>
            <p className="mt-1.5 mb-0 text-[14px] text-am-text-secondary">
              Organize your playlists into folders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-am-accent px-4 py-2.5 font-semibold whitespace-nowrap text-white transition-opacity hover:opacity-90"
          >
            <i className="bi bi-folder-plus" aria-hidden="true" /> New Folder
          </button>
        </div>

        {isCreating && (
          <form onSubmit={createFolder} className="mb-6 flex max-w-[520px] items-center gap-2.5">
            <input
              autoFocus
              aria-label="Folder name"
              placeholder="Folder name"
              value={folderName}
              onChange={(event) => setFolderName(event.target.value)}
              className="min-w-0 flex-1 rounded-md border border-am-border bg-am-surface px-3.5 py-[11px] text-am-text focus:border-am-accent"
            />
            <button
              type="submit"
              disabled={!folderName.trim()}
              className="cursor-pointer rounded-md border-0 bg-am-accent px-4 py-2.5 text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setFolderName('');
              }}
              className="cursor-pointer rounded-md border border-am-border bg-transparent px-3 py-2.5 text-am-text hover:bg-zinc-900/[0.05]"
            >
              Cancel
            </button>
          </form>
        )}

        <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4">
          {allFolders.map((folder) => {
            const isSelected = selectedFolderId === folder.id;
            const songCount = Array.isArray(folder.songs) ? folder.songs.length : 0;
            return (
              <div
                key={folder.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => setSelectedFolderId(isSelected ? null : folder.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedFolderId(isSelected ? null : folder.id);
                  }
                }}
                className={`relative flex min-h-[124px] cursor-pointer flex-col justify-between rounded-xl border bg-am-surface p-4 text-left transition-colors hover:bg-am-surface-elevated ${
                  isSelected ? 'border-am-accent' : 'border-am-border'
                }`}
              >
                <div className="flex items-center justify-between">
                  {folder.isSpecial ? (
                    <div className="grid h-[38px] w-[38px] place-items-center rounded-lg bg-gradient-to-br from-zinc-800 to-zinc-600">
                      <i className="bi bi-heart-fill text-[18px] text-white" aria-hidden="true" />
                    </div>
                  ) : (
                    <i className="bi bi-folder-fill text-[28px] text-am-accent" aria-hidden="true" />
                  )}

                  {!folder.isSpecial && (
                    <button
                      type="button"
                      aria-label={`Delete ${folder.name}`}
                      title="Delete folder"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteFolder(folder.id);
                      }}
                      className="flex cursor-pointer items-center border-0 bg-transparent p-1 text-[14px] text-am-text-secondary opacity-70 transition-all hover:text-am-danger hover:opacity-100"
                    >
                      <i className="bi bi-trash" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div>
                  <span
                    className="block truncate font-semibold text-am-text"
                    title={folder.name}
                  >
                    {folder.name}
                  </span>
                  <span className="text-[12px] text-am-text-secondary">
                    {songCount} {songCount === 1 ? 'song' : 'songs'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {selectedFolderId && (() => {
          const folder = allFolders.find((entry) => entry.id === selectedFolderId);
          if (!folder) return null;
          const songs = Array.isArray(folder.songs) ? folder.songs : [];

          return (
            <section aria-label={`${folder.name} songs`} className="mt-7">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {folder.isSpecial ? (
                    <div className="grid h-9 w-9 place-items-center rounded-md bg-gradient-to-br from-zinc-800 to-zinc-600">
                      <i className="bi bi-heart-fill text-[18px] text-white" aria-hidden="true" />
                    </div>
                  ) : (
                    <i className="bi bi-folder-fill text-[26px] text-am-accent" aria-hidden="true" />
                  )}
                  <div>
                    <h2 className="m-0 text-[20px] text-am-text">{folder.name}</h2>
                    <span className="text-[13px] text-am-text-secondary">
                      {songs.length} {songs.length === 1 ? 'song' : 'songs'}
                    </span>
                  </div>
                </div>

                {songs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => addToQueue(songs, 0)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-am-accent px-[18px] py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                  >
                    <i className="bi bi-play-fill text-[18px]" aria-hidden="true" /> Play All
                  </button>
                )}
              </div>

              {songs.length ? (
                <div className="flex flex-col gap-1">
                  {songs.map((song, index) => (
                    <div
                      key={song.id || index}
                      role="button"
                      tabIndex={0}
                      onClick={() => addToQueue(songs, index)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          addToQueue(songs, index);
                        }
                      }}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-md bg-transparent px-3 py-2.5 text-left text-am-text transition-colors hover:bg-zinc-900/[0.05]"
                    >
                      <span className="w-6 shrink-0 text-center text-[13px] text-am-text-secondary">
                        {index + 1}
                      </span>
                      {song.thumbnailUrl ? (
                        <img
                          src={song.thumbnailUrl}
                          alt=""
                          className="h-[38px] w-16 shrink-0 rounded object-cover"
                        />
                      ) : (
                        <span className="grid h-[38px] w-16 shrink-0 place-items-center rounded bg-zinc-200 text-am-text-secondary">
                          <i className="bi bi-music-note" aria-hidden="true" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-normal">
                          {song.title || 'Unknown title'}
                        </span>
                        <ChannelLink
                          name={song.artist}
                          channelId={song.channelId}
                          trackId={song.id}
                          onOpenChannel={onOpenChannel}
                          className="block text-[13px] text-am-text-secondary"
                        />
                      </span>

                      <button
                        type="button"
                        aria-label={isLiked(song.id) ? `Unlike ${song.title || 'song'}` : `Like ${song.title || 'song'}`}
                        title={isLiked(song.id) ? 'Unlike' : 'Like'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleLike(song);
                        }}
                        className={`flex cursor-pointer items-center border-0 bg-transparent p-1.5 text-[16px] transition-transform hover:scale-115 ${
                          isLiked(song.id) ? 'text-am-accent' : 'text-am-text-secondary'
                        }`}
                      >
                        <i className={isLiked(song.id) ? 'bi bi-heart-fill' : 'bi bi-heart'} aria-hidden="true" />
                      </button>

                      <span className="min-w-10 shrink-0 text-right text-[12px] text-am-text-secondary tabular-nums">
                        {formatDuration(song.duration)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-am-text-secondary">
                  {folder.isSpecial
                    ? 'No liked songs yet. Like songs anywhere in the app to see them here.'
                    : 'This folder is empty. Add songs from the search menu.'}
                </p>
              )}
            </section>
          );
        })()}
      </section>
    </main>
  );
};

export default PlaylistsPage;
