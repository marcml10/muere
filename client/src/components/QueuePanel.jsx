import { useEffect } from 'react';
import { useQueue } from '../playback/QueueContext';
import { usePlayback } from '../playback/playBack';
import { formatDuration } from '../search/resultFilter';
import ChannelLink from './ChannelLink';

const QueuePanel = ({ onOpenChannel } = {}) => {
  const { queue, isQueueVisible, toggleQueue, setQueue, removeFromQueue, playQueueItem } = useQueue();
  const { currentTrack } = usePlayback();

  useEffect(() => {
    if (!isQueueVisible) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        toggleQueue();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isQueueVisible, toggleQueue]);

  if (!isQueueVisible) return null;

  return (
    <aside className="queue-panel" aria-label="Up Next queue">
      <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="m-0 text-[18px] font-bold text-white">Queue</h2>
          {queue.length > 0 && (
            <span className="rounded-full bg-[#242424] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#b3b3b3]">
              {queue.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => setQueue([])}
              className="cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-semibold text-[#b3b3b3] transition-colors hover:text-white"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={toggleQueue}
            aria-label="Close queue"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#b3b3b3] transition-colors hover:bg-white/10 hover:text-white"
          >
            <i className="bi bi-x-lg text-[13px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="sidebar-scroll flex-1 space-y-1 overflow-y-auto pr-1">
        {queue.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <i className="bi bi-music-note-list mb-2 text-3xl text-[#727272]" aria-hidden="true" />
            <p className="m-0 text-[13px] font-medium text-[#b3b3b3]">Your queue is empty.</p>
            <p className="mt-1 mb-0 text-[12px] text-[#727272]">Play any song to build your Up Next list.</p>
          </div>
        ) : (
          queue.map((track, index) => {
            const isCurrent = currentTrack?.id === track.id;
            return (
              <div
                key={`${track.id}-${index}`}
                role="button"
                tabIndex={0}
                onClick={() => playQueueItem?.(index)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    playQueueItem?.(index);
                  }
                }}
                className={`group flex cursor-pointer items-center gap-2.5 rounded-lg p-2 transition-colors ${
                  isCurrent ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                }`}
              >
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[#282828]">
                  {track.thumbnailUrl ? (
                    <img
                      src={track.thumbnailUrl}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[#b3b3b3]">
                      <i className="bi bi-music-note text-[14px]" aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[13.5px] font-semibold ${isCurrent ? 'text-[#1db954]' : 'text-white'}`}>
                    {track.title}
                  </div>
                  <ChannelLink
                    name={track.artist}
                    channelId={track.channelId}
                    trackId={track.id}
                    onOpenChannel={onOpenChannel}
                    className="block truncate text-[12px] text-[#b3b3b3] hover:text-white"
                  />
                </div>

                {track.duration > 0 && (
                  <span className="shrink-0 font-mono text-[11.5px] text-[#b3b3b3] tabular-nums">
                    {formatDuration(track.duration)}
                  </span>
                )}

                <button
                  type="button"
                  aria-label={`Remove ${track.title || 'song'} from queue`}
                  title="Remove from queue"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFromQueue(index);
                  }}
                  className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#b3b3b3] opacity-70 transition-colors group-hover:opacity-100 hover:bg-white/10 hover:text-[#ff767b]"
                >
                  <i className="bi bi-x text-[17px]" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

export default QueuePanel;
