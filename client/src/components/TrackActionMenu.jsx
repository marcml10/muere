import { useState } from 'react';

const MENU_ITEM_CLASS =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] border-0 bg-transparent px-2.5 py-2 text-left text-[13px] text-am-text transition-colors hover:bg-zinc-900/[0.06]';

const DEFAULT_CONTAINER_CLASS =
  'w-[230px] rounded-2xl border border-zinc-900/10 bg-white/95 p-2 shadow-[0_14px_36px_rgba(15,23,42,0.14)] backdrop-blur-2xl';

const TrackActionMenu = ({
  song,
  playlistFolders = [],
  isLiked,
  toggleLike,
  isQueued,
  toggleSongInQueue,
  onAddToPlaylist,
  onClose,
  onStartSleepTimer,
  onShowInfo,
  className = '',
  closeOnMouseLeave = false,
}) => {
  const [openSubmenu, setOpenSubmenu] = useState(null);

  const liked = isLiked(song.id);
  const queued = isQueued(song.id);

  return (
    <div
      role="menu"
      onClick={(e) => e.stopPropagation()}
      onMouseLeave={closeOnMouseLeave ? onClose : undefined}
      className={className || DEFAULT_CONTAINER_CLASS}
    >
      <button
        type="button"
        role="menuitem"
        aria-expanded={openSubmenu === 'playlist'}
        onClick={() => setOpenSubmenu((prev) => (prev === 'playlist' ? null : 'playlist'))}
        className={MENU_ITEM_CLASS}
      >
        <i className="bi bi-music-note-list" aria-hidden="true" />
        <span>Add to playlist</span>
        <i className="bi bi-chevron-right ml-auto" aria-hidden="true" />
      </button>

      {openSubmenu === 'playlist' && (
        <div className="my-0.5 mb-1.5 max-h-40 overflow-y-auto border-l border-zinc-900/12 pl-2">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              if (!liked) toggleLike(song);
              onClose();
            }}
            className={MENU_ITEM_CLASS}
          >
            <i
              className={liked ? 'bi bi-heart-fill text-am-accent' : 'bi bi-heart'}
              aria-hidden="true"
            />
            <span className="truncate">Liked Songs {liked ? '✓' : ''}</span>
          </button>

          {playlistFolders.map((folder) => (
            <button
              type="button"
              role="menuitem"
              key={folder.id}
              onClick={() => {
                onAddToPlaylist(folder.id, song);
                onClose();
              }}
              className={MENU_ITEM_CLASS}
            >
              <i className="bi bi-folder" aria-hidden="true" />
              <span className="truncate">{folder.name}</span>
            </button>
          ))}
        </div>
      )}

      {onStartSleepTimer && (
        <>
          <button
            type="button"
            role="menuitem"
            aria-expanded={openSubmenu === 'sleep'}
            onClick={() => setOpenSubmenu((prev) => (prev === 'sleep' ? null : 'sleep'))}
            className={MENU_ITEM_CLASS}
          >
            <i className="bi bi-moon-stars" aria-hidden="true" />
            <span>Sleep timer</span>
            <i className="bi bi-chevron-right ml-auto" aria-hidden="true" />
          </button>

          {openSubmenu === 'sleep' && (
            <div className="my-0.5 mb-1.5 border-l border-zinc-900/12 pl-2">
              {[5, 10, 15, 30, 60].map((minutes) => (
                <button
                  type="button"
                  role="menuitem"
                  key={minutes}
                  onClick={() => {
                    onStartSleepTimer(minutes);
                    onClose();
                  }}
                  className={MENU_ITEM_CLASS}
                >
                  <i className="bi bi-clock" aria-hidden="true" />
                  <span>{minutes} minutes</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          toggleSongInQueue(song);
          onClose();
        }}
        className={MENU_ITEM_CLASS}
      >
        <i className={queued ? 'bi bi-check-circle' : 'bi bi-plus-circle'} aria-hidden="true" />
        <span>{queued ? 'Remove from queue' : 'Add to queue'}</span>
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          toggleLike(song);
          onClose();
        }}
        className={MENU_ITEM_CLASS}
      >
        <i
          className={liked ? 'bi bi-heart-fill text-am-accent' : 'bi bi-heart'}
          aria-hidden="true"
        />
        <span>{liked ? 'Remove from Liked' : 'Like'}</span>
      </button>

      {onShowInfo && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onShowInfo(song);
            onClose();
          }}
          className={MENU_ITEM_CLASS}
        >
          <i className="bi bi-info-circle" aria-hidden="true" />
          <span>Song info</span>
        </button>
      )}
    </div>
  );
};

export default TrackActionMenu;
