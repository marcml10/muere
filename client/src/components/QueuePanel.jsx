import { useEffect } from 'react';
import { useQueue } from '../playback/QueueContext';
import { formatDuration } from '../search/resultFilter';
import ChannelLink from './ChannelLink';

const QueuePanel = ({ onOpenChannel } = {}) => {
  const { queue, isQueueVisible, toggleQueue, setQueue, removeFromQueue, playQueueItem } = useQueue();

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
      <div className="queue-header">
        <h2 className="m-0 text-[20px] font-bold text-am-text">Up Next</h2>
        <button
          type="button"
          onClick={() => setQueue([])}
          className="cursor-pointer border-0 bg-transparent p-0 text-[14px] font-semibold text-am-text-secondary transition-colors hover:text-am-text"
        >
          Clear
        </button>
      </div>

      <div className="queue-list">
        {queue.map((track, index) => (
          <div
            key={`${track.id}-${index}`}
            role="button"
            tabIndex={0}
            className="queue-item"
            onClick={() => playQueueItem?.(index)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                playQueueItem?.(index);
              }
            }}
          >
            <div className="queue-item-art-wrapper relative flex">
              <img src={track.thumbnailUrl} alt={track.title} className="queue-item-art" />
              <button
                type="button"
                className="queue-item-remove absolute -top-1.5 -left-1.5 h-4 w-4 cursor-pointer items-center justify-center rounded-full border-0 bg-zinc-900 p-0 text-white shadow-[0_2px_4px_rgba(0,0,0,0.25)]"
                aria-label={`Remove ${track.title || 'song'} from queue`}
                title="Remove from queue"
                onClick={(e) => {
                  e.stopPropagation();
                  removeFromQueue(index);
                }}
              >
                <i className="bi bi-dash text-[16px] leading-none" aria-hidden="true" />
              </button>
            </div>
            <div className="queue-item-info">
              <div className="queue-item-title">{track.title}</div>
              <ChannelLink
                name={track.artist}
                channelId={track.channelId}
                trackId={track.id}
                onOpenChannel={onOpenChannel}
                className="queue-item-artist block"
              />
            </div>
            {track.duration > 0 && (
              <div className="ml-auto shrink-0 pl-2 text-[12px] text-am-text-secondary tabular-nums">
                {formatDuration(track.duration)}
              </div>
            )}
          </div>
        ))}
      </div>
    </aside>
  );
};

export default QueuePanel;
