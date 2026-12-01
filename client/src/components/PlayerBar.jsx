import { usePlayback } from '../playback/playBack';
import { useQueue } from '../playback/QueueContext';
import { useLiked } from '../playback/LikedContext';
import { SeekBackward10Icon, SeekForward10Icon } from './SeekIcons';
import ChannelLink from './ChannelLink';

const formatTime = (time) => {
  if (!time || Number.isNaN(time) || time < 0) return '0:00';
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60);
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
};

const PlayerBar = ({ onOpenCurrentSong, onOpenChannel }) => {
  const {
    currentTrack,
    isPlaying,
    togglePlayPause,
    currentTime,
    duration,
    seekTo,
    volume,
    setVolume,
    toggleMute,
  } = usePlayback();
  const {
    nextTrack,
    previousTrack,
    isQueueVisible,
    toggleQueue,
    isRepeat,
    isShuffle,
    toggleRepeat,
    toggleShuffle,
  } = useQueue();
  const { isLiked, toggleLike } = useLiked();

  const isCurrentTrackLiked = Boolean(currentTrack && isLiked(currentTrack.id));

  const effectiveDuration =
    Number.isFinite(duration) && duration > 0
      ? duration
      : Number(currentTrack?.duration) > 0
        ? Number(currentTrack.duration)
        : 0;

  const progressPct =
    effectiveDuration > 0 && Number.isFinite(currentTime)
      ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100))
      : 0;

  const handleSeek = (e) => {
    seekTo(parseFloat(e.target.value));
  };

  const handleSeekBackward10 = () => {
    seekTo(Math.max(0, (currentTime || 0) - 10));
  };

  const handleSeekForward10 = () => {
    const cap = effectiveDuration > 0 ? effectiveDuration : Infinity;
    seekTo(Math.min(cap, (currentTime || 0) + 10));
  };

  return (
    <footer className="player-bar select-none">
      {/* Left: Artwork + Track Meta + Like (shared across mobile mini-player & desktop) */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenCurrentSong}
          disabled={!currentTrack}
          aria-label="Open Now Playing"
          title={currentTrack ? 'Open Now Playing' : 'Nothing is playing'}
          className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-md border-0 bg-[#282828] p-0 md:h-14 md:w-14 ${
            currentTrack ? 'cursor-pointer' : 'cursor-default'
          }`}
        >
          {currentTrack?.thumbnailUrl ? (
            <img
              src={currentTrack.thumbnailUrl}
              alt={currentTrack.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-[#b3b3b3]">
              <i className="bi bi-music-note-beamed text-[18px]" aria-hidden="true" />
            </div>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => currentTrack && onOpenCurrentSong?.()}
              disabled={!currentTrack}
              className={`truncate border-0 bg-transparent p-0 text-left text-[13.5px] font-semibold md:text-[14px] ${
                currentTrack ? 'cursor-pointer text-white hover:underline' : 'cursor-default text-[#b3b3b3]'
              }`}
            >
              {currentTrack ? currentTrack.title : 'Not Playing'}
            </button>
          </div>
          <div className="truncate text-[11.5px] text-[#b3b3b3] md:text-[12px]">
            {currentTrack ? (
              <ChannelLink
                name={currentTrack.artist}
                channelId={currentTrack.channelId}
                trackId={currentTrack.id}
                onOpenChannel={onOpenChannel}
                className="hover:text-white"
              />
            ) : (
              <span>Select a song to start listening</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => currentTrack && toggleLike(currentTrack)}
          disabled={!currentTrack}
          title={!currentTrack ? 'No song playing' : isCurrentTrackLiked ? 'Unlike' : 'Save to Liked Songs'}
          aria-label={
            !currentTrack
              ? 'Like'
              : isCurrentTrackLiked
                ? `Unlike ${currentTrack.title || 'song'}`
                : `Like ${currentTrack.title || 'song'}`
          }
          className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent transition-transform hover:scale-110 disabled:cursor-default disabled:opacity-35 ${
            isCurrentTrackLiked ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
          }`}
        >
          <i className={`bi ${isCurrentTrackLiked ? 'bi-heart-fill' : 'bi-heart'} text-[16px]`} aria-hidden="true" />
        </button>

        {/* Mobile Mini-Player Play Button */}
        <button
          type="button"
          onClick={togglePlayPause}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-[#1db954] text-black shadow-[0_4px_14px_rgba(29,185,84,0.4)] md:hidden"
        >
          <i className={`bi ${isPlaying ? 'bi-pause-fill' : 'bi-play-fill ml-0.5'} text-[20px]`} aria-hidden="true" />
        </button>
      </div>

      {/* Mobile Bottom Micro Progress Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-0 left-3 h-[2px] overflow-hidden rounded-full bg-white/15 md:hidden"
      >
        <div className="h-full bg-[#1db954] transition-[width] duration-150" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Center: Transport Controls + Scrubber (Desktop) */}
      <div className="hidden flex-col items-center gap-1.5 md:flex">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleShuffle}
            title="Shuffle"
            aria-label="Toggle shuffle"
            aria-pressed={isShuffle}
            className={`relative grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[16px] transition-colors ${
              isShuffle ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
            }`}
          >
            <i className="bi bi-shuffle" aria-hidden="true" />
            {isShuffle && (
              <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#1db954]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleSeekBackward10}
            title="Seek 10 seconds backward"
            aria-label="Seek 10 seconds backward"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#b3b3b3] transition-colors hover:text-white"
          >
            <SeekBackward10Icon size={18} />
          </button>

          <button
            type="button"
            onClick={previousTrack}
            title="Previous track"
            aria-label="Previous track"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[19px] text-[#b3b3b3] transition-colors hover:text-white"
          >
            <i className="bi bi-skip-start-fill" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            title={isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border-0 bg-white text-black shadow-md transition-all hover:scale-105 hover:bg-[#1db954]"
          >
            <i className={`bi ${isPlaying ? 'bi-pause-fill' : 'bi-play-fill ml-0.5'} text-[21px]`} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={nextTrack}
            title="Next track"
            aria-label="Next track"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[19px] text-[#b3b3b3] transition-colors hover:text-white"
          >
            <i className="bi bi-skip-end-fill" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleSeekForward10}
            title="Seek 10 seconds forward"
            aria-label="Seek 10 seconds forward"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[#b3b3b3] transition-colors hover:text-white"
          >
            <SeekForward10Icon size={18} />
          </button>

          <button
            type="button"
            onClick={toggleRepeat}
            title="Repeat"
            aria-label="Toggle repeat"
            aria-pressed={isRepeat}
            className={`relative grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[16px] transition-colors ${
              isRepeat ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
            }`}
          >
            <i className="bi bi-repeat" aria-hidden="true" />
            {isRepeat && (
              <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#1db954]" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex w-full max-w-[560px] items-center gap-2.5">
          <span className="w-10 text-right font-mono text-[11px] text-[#b3b3b3] tabular-nums">
            {formatTime(currentTime)}
          </span>
          <div className="group relative flex h-4 flex-1 items-center">
            <div className="h-1 w-full overflow-hidden rounded-full bg-[#4d4d4d]">
              <div
                className="h-full rounded-full bg-white transition-colors group-hover:bg-[#1db954]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              aria-label="Track progress"
              min="0"
              max={effectiveDuration > 0 ? effectiveDuration : 100}
              value={Number.isFinite(currentTime) ? currentTime : 0}
              onChange={handleSeek}
              className="sp-range absolute inset-0 m-0 h-full w-full"
            />
          </div>
          <span className="w-10 font-mono text-[11px] text-[#b3b3b3] tabular-nums">
            {formatTime(effectiveDuration)}
          </span>
        </div>
      </div>

      {/* Right: Queue, Volume Slider, Expand (Desktop) */}
      <div className="hidden items-center justify-end gap-2.5 md:flex">
        <button
          type="button"
          onClick={toggleQueue}
          aria-label="Open queue"
          aria-expanded={isQueueVisible}
          title="Queue"
          className={`relative grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[17px] transition-colors ${
            isQueueVisible ? 'text-[#1db954]' : 'text-[#b3b3b3] hover:text-white'
          }`}
        >
          <i className="bi bi-list-ul" aria-hidden="true" />
          {isQueueVisible && (
            <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#1db954]" aria-hidden="true" />
          )}
        </button>

        <div className="group flex w-28 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={volume === 0 ? 'Unmute' : 'Mute'}
            title={volume === 0 ? 'Unmute' : 'Mute'}
            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[17px] text-[#b3b3b3] transition-colors hover:text-white"
          >
            <i
              className={volume === 0 ? 'bi bi-volume-mute-fill' : 'bi bi-volume-up-fill'}
              aria-hidden="true"
            />
          </button>
          <div className="relative flex h-4 flex-1 items-center">
            <div className="h-1 w-full overflow-hidden rounded-full bg-[#4d4d4d]">
              <div
                className="h-full rounded-full bg-white transition-colors group-hover:bg-[#1db954]"
                style={{ width: `${volume}%` }}
              />
            </div>
            <input
              type="range"
              aria-label="Volume"
              min="0"
              max="100"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="sp-range absolute inset-0 m-0 h-full w-full"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCurrentSong}
          disabled={!currentTrack}
          aria-label="Expand Now Playing"
          title="Full screen player"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[15px] text-[#b3b3b3] transition-colors hover:text-white disabled:cursor-default disabled:opacity-35"
        >
          <i className="bi bi-arrows-angle-expand" aria-hidden="true" />
        </button>
      </div>
    </footer>
  );
};

export default PlayerBar;
