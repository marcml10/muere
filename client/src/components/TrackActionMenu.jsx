import { useState } from 'react';

const MENU_ITEM_CLASS =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-md border-0 bg-transparent px-2.5 py-2 text-left text-[13px] font-medium text-[#e5e2e1] transition-colors hover:bg-white/10 hover:text-white';

const DEFAULT_CONTAINER_CLASS =
  'w-[236px] rounded-xl border border-white/10 bg-[#282828] p-1.5 text-white shadow-[0_16px_40px_rgba(0,0,0,0.7)]';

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
        <i className="bi bi-music-note-list text-[#b3b3b3]" aria-hidden="true" />
        <span>Add to playlist</span>
        <i className="bi bi-chevron-right ml-auto text-[11px] text-[#b3b3b3]" aria-hidden="true" />
      </button>

      {openSubmenu === 'playlist' && (
        <div className="my-1 max-h-40 overflow-y-auto border-l border-white/15 pl-2">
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
              className={liked ? 'bi bi-heart-fill text-[#1db954]' : 'bi bi-heart text-[#b3b3b3]'}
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
              <i className="bi bi-folder text-[#b3b3b3]" aria-hidden="true" />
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
            <i className="bi bi-moon-stars text-[#b3b3b3]" aria-hidden="true" />
            <span>Sleep timer</span>
            <i className="bi bi-chevron-right ml-auto text-[11px] text-[#b3b3b3]" aria-hidden="true" />
          </button>

          {openSubmenu === 'sleep' && (
            <div className="my-1 border-l border-white/15 pl-2">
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
                  <i className="bi bi-clock text-[#b3b3b3]" aria-hidden="true" />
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
        <i
          className={queued ? 'bi bi-check-circle-fill text-[#1db954]' : 'bi bi-plus-circle text-[#b3b3b3]'}
          aria-hidden="true"
        />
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
          className={liked ? 'bi bi-heart-fill text-[#1db954]' : 'bi bi-heart text-[#b3b3b3]'}
          aria-hidden="true"
        />
        <span>{liked ? 'Remove from Liked' : 'Save to Liked Songs'}</span>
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
          <i className="bi bi-info-circle text-[#b3b3b3]" aria-hidden="true" />
          <span>Song info</span>
        </button>
      )}
    </div>
  );
};

export default TrackActionMenu;
