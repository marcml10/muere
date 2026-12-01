import ChannelLink from './ChannelLink';
import { formatDuration, formatViewCount } from '../search/resultFilter';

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

const TrackRow = ({
  track,
  index,
  isCurrent = false,
  isPlaying = false,
  liked = false,
  showIndex = true,
  showViews = false,
  onPlay,
  onTogglePause,
  onToggleLike,
  onOpenChannel,
  onRemove,
  removeLabel = 'Remove',
  onOpenMenu,
  isMenuOpen = false,
  trailingSlot = null,
}) => {
  const { title, isExplicit } = parseTrackTitle(track?.title);
  const durationSec =
    Number(track?.duration) > 0
      ? Number(track.duration)
      : Number(track?.durationMs) > 0
        ? Math.floor(Number(track.durationMs) / 1000)
        : 0;

  const handleRowActivate = () => {
    if (isCurrent && onTogglePause) {
      onTogglePause();
    } else {
      onPlay?.();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleRowActivate}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleRowActivate();
        }
      }}
      className={`group flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 transition-colors ${
        isCurrent ? 'bg-white/[0.1]' : 'hover:bg-white/[0.07]'
      }`}
    >
      {showIndex && (
        <div className="flex w-6 shrink-0 items-center justify-center">
          {isCurrent ? (
            <>
              <span className="flex items-end gap-[2px] h-3.5 group-hover:hidden" aria-hidden="true">
                <span className={`w-[2.5px] rounded-full bg-[#1db954] ${isPlaying ? 'h-full animate-pulse' : 'h-1.5'}`} />
                <span className={`w-[2.5px] rounded-full bg-[#1db954] ${isPlaying ? 'h-2/3 animate-pulse' : 'h-2.5'}`} />
                <span className={`w-[2.5px] rounded-full bg-[#1db954] ${isPlaying ? 'h-4/5 animate-pulse' : 'h-1.5'}`} />
              </span>
              <i
                className={`bi ${isPlaying ? 'bi-pause-fill' : 'bi-play-fill'} hidden text-[16px] text-[#1db954] group-hover:inline-flex`}
                aria-hidden="true"
              />
            </>
          ) : (
            <>
              <span className="font-mono text-[12px] text-[#b3b3b3] tabular-nums group-hover:hidden">
                {index + 1}
              </span>
              <i
                className="bi bi-play-fill hidden text-[16px] text-white group-hover:inline-flex"
                aria-hidden="true"
              />
            </>
          )}
        </div>
      )}

      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[#282828]">
        {track?.thumbnailUrl ? (
          <img
            src={track.thumbnailUrl}
            alt={title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-[#b3b3b3]">
            <i className="bi bi-music-note-beamed text-[15px]" aria-hidden="true" />
          </div>
        )}
        {!showIndex && (
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100"
          >
            <i className={`bi ${isCurrent && isPlaying ? 'bi-pause-fill' : 'bi-play-fill'} text-[16px]`} />
          </span>
        )}
      </div>

      <div className="grid min-w-0 flex-1 items-center gap-x-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`truncate text-[14px] font-semibold ${
              isCurrent ? 'text-[#1db954]' : 'text-white'
            }`}
            title={title}
          >
            {title}
          </span>
          {isExplicit && (
            <span className="shrink-0 rounded-[3px] bg-white/15 px-1 py-px text-[9px] leading-none font-bold text-[#e5e2e1] uppercase">
              E
            </span>
          )}
        </div>

        <div className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-[#b3b3b3]">
          <ChannelLink
            name={track?.artist}
            channelId={track?.channelId}
            trackId={track?.id}
            onOpenChannel={onOpenChannel}
            className="truncate hover:text-white"
          />
          {showViews && track?.viewCount > 0 && (
            <span className="hidden shrink-0 text-[11.5px] text-[#727272] sm:inline">
              • {formatViewCount(track.viewCount)}
            </span>
          )}
        </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {onToggleLike && (
          <button
            type="button"
            aria-label={liked ? `Unlike ${title}` : `Like ${title}`}
            aria-pressed={liked}
            title={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike(track);
            }}
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent transition-all hover:scale-110 ${
              liked
                ? 'text-[#1db954] opacity-100'
                : 'text-[#b3b3b3] opacity-70 group-hover:opacity-100 hover:text-white'
            }`}
          >
            <i className={`bi ${liked ? 'bi-heart-fill' : 'bi-heart'} text-[14px]`} aria-hidden="true" />
          </button>
        )}

        <span className="hidden w-11 text-right font-mono text-[12px] text-[#b3b3b3] tabular-nums sm:inline">
          {durationSec > 0 ? formatDuration(durationSec) : '--:--'}
        </span>

        {onRemove && (
          <button
            type="button"
            aria-label={`${removeLabel} ${title}`}
            title={removeLabel}
            onClick={(e) => {
              e.stopPropagation();
              onRemove(track);
            }}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#b3b3b3] opacity-70 transition-colors group-hover:opacity-100 hover:bg-white/10 hover:text-[#ff767b]"
          >
            <i className="bi bi-trash text-[14px]" aria-hidden="true" />
          </button>
        )}

        {onOpenMenu && (
          <button
            type="button"
            aria-label={`More options for ${title}`}
            aria-expanded={isMenuOpen}
            title="More options"
            onClick={(e) => onOpenMenu(e)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#b3b3b3] opacity-80 transition-colors group-hover:opacity-100 hover:bg-white/10 hover:text-white"
          >
            <i className="bi bi-three-dots text-[16px]" aria-hidden="true" />
          </button>
        )}

        {trailingSlot}
      </div>
    </div>
  );
};

export default TrackRow;
