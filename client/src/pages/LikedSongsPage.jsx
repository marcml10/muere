import { useLiked } from '../playback/LikedContext';
import { useQueue } from '../playback/QueueContext';
import ChannelLink from '../components/ChannelLink';
import PageBackButton from '../components/PageBackButton';

const formatDuration = (duration) => {
  const seconds = Number(duration);
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
};

const LikedSongsPage = ({ onOpenChannel, onBack, canGoBack = true } = {}) => {
  const { likedSongs, toggleLike, removeLikedSong } = useLiked();
  const { addToQueue } = useQueue();

  return (
    <main className="main-content">
      <header className="header !justify-start gap-3.5">
        <PageBackButton onBack={onBack} disabled={!canGoBack} />
        <h1>Liked Songs</h1>
      </header>

      <section aria-label="Liked songs">
        <div className="mt-3 mb-7 flex items-center gap-[18px]">
          <div className="grid h-28 w-28 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-zinc-800 to-zinc-600 shadow-sm">
            <i className="bi bi-heart-fill text-[42px] text-white" aria-hidden="true" />
          </div>
          <div>
            <div className="text-[12px] font-semibold tracking-[0.08em] text-am-text-secondary uppercase">
              Playlist
            </div>
            <h2 className="my-1.5 text-[30px] text-am-text">Liked Songs</h2>
            <div className="text-[14px] text-am-text-secondary">
              {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'}
            </div>
          </div>
        </div>

        {likedSongs.length === 0 ? (
          <div className="py-7 text-center text-am-text-secondary">
            <i className="bi bi-heart mb-3 block text-[32px]" aria-hidden="true" />
            Songs you like will show up here. Tap the heart on any song to add it.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-[32px_minmax(0,1fr)_auto] gap-4 border-b border-am-border px-3 pb-2.5 text-[12px] text-am-text-secondary">
              <span>#</span>
              <span>Title</span>
              <span className="text-right">
                <i className="bi bi-clock" aria-hidden="true" />
              </span>
            </div>
            {likedSongs.map((song, index) => (
              <div
                key={song.id}
                role="button"
                tabIndex={0}
                onClick={() => addToQueue(likedSongs, index)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    addToQueue(likedSongs, index);
                  }
                }}
                className="grid cursor-pointer grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-4 rounded-md px-3 py-2.5 transition-colors hover:bg-zinc-900/[0.05]"
              >
                <span className="text-[14px] text-am-text-secondary">{index + 1}</span>
                <span className="flex min-w-0 items-center gap-3">
                  {song.thumbnailUrl ? (
                    <img
                      src={song.thumbnailUrl}
                      alt=""
                      className="h-10 w-[72px] shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="grid h-10 w-[72px] shrink-0 place-items-center rounded bg-zinc-200 text-am-text-secondary">
                      <i className="bi bi-music-note" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-am-text">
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
                </span>
                <span className="flex items-center gap-3.5 text-[13px] text-am-text-secondary">
                  <button
                    type="button"
                    aria-label={`Liked ${song.title || 'song'}`}
                    title="Liked"
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleLike(song);
                    }}
                    className="flex cursor-pointer items-center border-0 bg-transparent p-1 text-[16px] text-am-accent transition-transform hover:scale-115"
                  >
                    <i className="bi bi-heart-fill" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    aria-label={`Remove ${song.title || 'song'} from liked songs`}
                    title="Remove from liked songs"
                    onClick={(event) => {
                      event.stopPropagation();
                      if (removeLikedSong) {
                        removeLikedSong(song.id);
                      } else {
                        toggleLike(song);
                      }
                    }}
                    className="flex cursor-pointer items-center border-0 bg-transparent p-1 text-[15px] text-am-text-secondary transition-all hover:scale-115 hover:text-am-danger"
                  >
                    <i className="bi bi-trash" aria-hidden="true" />
                  </button>

                  <span className="min-w-9 text-right tabular-nums">
                    {formatDuration(song.duration)}
                  </span>
                </span>
              </div>
            ))}
          </>
        )}
      </section>
    </main>
  );
};

export default LikedSongsPage;
