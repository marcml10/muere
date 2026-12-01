import { useState, useRef, useEffect, useCallback } from 'react';
import { useLiked } from '../playback/LikedContext';
import { usePlayback } from '../playback/playBack';
import { useQueue } from '../playback/QueueContext';
import { formatDuration } from '../search/resultFilter';
import { SeekBackward10Icon, SeekForward10Icon } from '../components/SeekIcons';
import ChannelLink from '../components/ChannelLink';

const formatTime = (time) => {
  const seconds = Number(time);
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
};

const CurrentSongPage = ({ onBack, onOpenChannel }) => {
  const [isClosing, setIsClosing] = useState(false);
  const closingTimeoutRef = useRef(null);

  const { currentTrack, isPlaying, togglePlayPause, currentTime, duration, seekTo } = usePlayback();
  const {
    queue,
    playQueueItem,
    removeFromQueue,
    setQueue,
    nextTrack,
    previousTrack,
    isShuffle,
    isRepeat,
    toggleShuffle,
    toggleRepeat,
  } = useQueue();
  const { isLiked, toggleLike } = useLiked();

  const handleBack = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closingTimeoutRef.current = setTimeout(() => {
      onBack();
    }, 240);
  }, [isClosing, onBack]);

  useEffect(() => {
    return () => {
      if (closingTimeoutRef.current) {
        clearTimeout(closingTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleBack]);

  const effectiveDuration =
    Number(duration) > 0 ? Number(duration) : Number(currentTrack?.duration) || 0;
  const progressPct =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, ((currentTime || 0) / effectiveDuration) * 100))
      : 0;
  const liked = Boolean(currentTrack && isLiked(currentTrack.id));

  return (
    <main className={`current-song-page${isClosing ? ' is-closing' : ''}`}>
      {currentTrack?.thumbnailUrl && (
        <div className="current-song-aurora" aria-hidden="true">
          <img src={currentTrack.thumbnailUrl} alt="" referrerPolicy="no-referrer" />
          <span className="current-song-aurora-glow current-song-aurora-glow-one" />
          <span className="current-song-aurora-glow current-song-aurora-glow-two" />
          <span className="current-song-aurora-glow current-song-aurora-glow-three" />
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Back to previous page"
          title="Back"
          disabled={isClosing}
          className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/10 bg-black/50 text-white backdrop-blur-md transition-all hover:scale-105 hover:bg-[#282828] disabled:opacity-40"
        >
          <i className="bi bi-chevron-down text-[18px]" aria-hidden="true" />
        </button>

        <div className="text-center">
          <span className="block font-mono text-[10.5px] font-bold tracking-[0.2em] text-[#1db954] uppercase">
            Now Playing
          </span>
          {currentTrack && (
            <span className="block max-w-[260px] truncate text-[12.5px] font-semibold text-[#b3b3b3]">
              {currentTrack.artist}
            </span>
          )}
        </div>

        <div className="w-10" aria-hidden="true" />
      </header>

      {currentTrack ? (
        <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-start gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Stage: Artwork + Controls */}
          <section
            aria-label="Current song player"
            className="flex flex-col items-center gap-6 lg:col-span-7"
          >
            <div className="w-full max-w-[380px] aspect-square overflow-hidden rounded-2xl bg-[#181818] shadow-[0_24px_64px_rgba(0,0,0,0.75)] ring-1 ring-white/10">
              {currentTrack.thumbnailUrl ? (
                <img
                  src={currentTrack.thumbnailUrl}
                  alt={`${currentTrack.title || 'Current song'} artwork`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-[#727272]">
                  <i className="bi bi-music-note-beamed text-6xl" aria-hidden="true" />
                </div>
              )}
            </div>

            <div className="flex w-full max-w-[460px] items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h1 className="m-0 truncate text-[22px] font-extrabold tracking-tight text-white sm:text-[28px]">
                  {currentTrack.title || 'Unknown title'}
                </h1>
                <div className="mt-1 truncate text-[15px] font-medium text-[#b3b3b3]">
                  <ChannelLink
                    name={currentTrack.artist}
                    channelId={currentTrack.channelId}
                    trackId={currentTrack.id}
                    onOpenChannel={onOpenChannel}
                    className="hover:text-white"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => toggleLike(currentTrack)}
                aria-label={liked ? 'Unlike song' : 'Like song'}
                title={liked ? 'Unlike' : 'Like'}
                className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-white/10 transition-transform hover:scale-110 ${
                  liked ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
                }`}
              >
                <i className={`bi ${liked ? 'bi-heart-fill' : 'bi-heart'} text-[20px]`} aria-hidden="true" />
              </button>
            </div>

            {/* Progress Scrubber */}
            <div className="w-full max-w-[460px] space-y-1.5">
              <div className="group relative flex h-5 items-center">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-white transition-colors group-hover:bg-[#1db954]"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  aria-label="Track position"
                  min="0"
                  max={effectiveDuration || 100}
                  value={Math.min(currentTime || 0, effectiveDuration || 100)}
                  onChange={(event) => seekTo(Number(event.target.value))}
                  className="sp-range absolute inset-0 m-0 h-full w-full"
                />
              </div>
              <div className="flex justify-between font-mono text-[11.5px] text-[#b3b3b3] tabular-nums">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(effectiveDuration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="flex w-full max-w-[460px] items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/40 px-4 py-3 backdrop-blur-md">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Toggle shuffle"
                aria-pressed={isShuffle}
                title="Shuffle"
                className={`grid h-10 w-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[19px] transition-colors ${
                  isShuffle ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
                }`}
              >
                <i className="bi bi-shuffle" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => seekTo(Math.max(0, (currentTime || 0) - 10))}
                aria-label="Seek 10 seconds backward"
                title="Seek 10 seconds backward"
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#b3b3b3] transition-colors hover:text-white"
              >
                <SeekBackward10Icon size={22} />
              </button>

              <button
                type="button"
                onClick={previousTrack}
                aria-label="Previous track"
                title="Previous"
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[24px] text-white transition-transform hover:scale-110"
              >
                <i className="bi bi-skip-start-fill" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                title={isPlaying ? 'Pause' : 'Play'}
                className="grid h-14 w-14 cursor-pointer place-items-center rounded-full border-0 bg-white text-black shadow-[0_8px_28px_rgba(29,185,84,0.35)] transition-all hover:scale-105 hover:bg-[#1db954]"
              >
                <i className={`bi ${isPlaying ? 'bi-pause-fill' : 'bi-play-fill ml-0.5'} text-[30px]`} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={nextTrack}
                aria-label="Next track"
                title="Next"
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[24px] text-white transition-transform hover:scale-110"
              >
                <i className="bi bi-skip-end-fill" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => seekTo(Math.min(effectiveDuration || Infinity, (currentTime || 0) + 10))}
                aria-label="Seek 10 seconds forward"
                title="Seek 10 seconds forward"
                className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#b3b3b3] transition-colors hover:text-white"
              >
                <SeekForward10Icon size={22} />
              </button>

              <button
                type="button"
                onClick={toggleRepeat}
                aria-label="Toggle repeat"
                aria-pressed={isRepeat}
                title="Repeat"
                className={`grid h-10 w-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[19px] transition-colors ${
                  isRepeat ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
                }`}
              >
                <i className="bi bi-repeat" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Right Column: Frosted Up Next Queue */}
          <section
            aria-label="Queue list"
            className="flex h-[460px] flex-col rounded-2xl border border-white/10 bg-[#121212]/75 p-5 backdrop-blur-2xl lg:col-span-5 lg:h-[580px]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <h2 className="m-0 text-[17px] font-bold text-white">Up Next</h2>
                {queue.length > 0 && (
                  <span className="rounded-full bg-[#242424] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1db954]">
                    {queue.length}
                  </span>
                )}
              </div>
              {queue.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQueue([])}
                  title="Clear all songs from queue"
                  className="cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-semibold text-[#b3b3b3] transition-colors hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="sidebar-scroll flex-1 space-y-1 overflow-y-auto pr-1">
              {queue.length > 0 ? (
                queue.map((track, index) => {
                  const isCurrentItem = currentTrack?.id === track.id;
                  return (
                    <div
                      key={`${track.id}-${index}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => playQueueItem(index)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          playQueueItem(index);
                        }
                      }}
                      className={`group flex cursor-pointer items-center gap-3 rounded-lg p-2 transition-colors ${
                        isCurrentItem ? 'bg-[#1db954]/15' : 'hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-[#282828]">
                        {track.thumbnailUrl ? (
                          <img
                            src={track.thumbnailUrl}
                            alt={track.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-[#b3b3b3]">
                            <i className="bi bi-music-note" aria-hidden="true" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <span className={`block truncate text-[13.5px] font-semibold ${isCurrentItem ? 'text-[#1db954]' : 'text-white'}`}>
                          {track.title}
                        </span>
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
                        aria-label="Remove from queue"
                        title="Remove"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFromQueue(index);
                        }}
                        className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#b3b3b3] opacity-70 transition-colors group-hover:opacity-100 hover:bg-white/10 hover:text-[#ff767b]"
                      >
                        <i className="bi bi-x-lg text-[12px]" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                  <i className="bi bi-music-note-list mb-2 text-3xl text-[#727272]" aria-hidden="true" />
                  <p className="m-0 text-[14px] font-semibold text-white">Queue is empty</p>
                  <p className="mt-1 mb-0 text-[12px] text-[#b3b3b3]">
                    Add songs from Search or Home to play next.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 text-center text-[#b3b3b3]">
          <i className="bi bi-music-note-beamed text-5xl text-[#727272]" aria-hidden="true" />
          <p className="m-0 text-[15px]">Play a song to see it here.</p>
        </div>
      )}
    </main>
  );
};

export default CurrentSongPage;
