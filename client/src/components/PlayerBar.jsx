import { useEffect, useRef, useState } from 'react';
import { usePlayback } from '../playback/playBack';
import { useQueue } from '../playback/QueueContext';
import { useLiked } from '../playback/LikedContext';
import { SeekBackward10Icon, SeekForward10Icon } from './SeekIcons';
import ChannelLink from './ChannelLink';

const INTERACTIVE_SELECTOR =
  'button, input, select, textarea, a, [role="button"], .dock-progress-wrapper';

const clampX = (x, width) => {
  const maxLeft = Math.max(0, window.innerWidth - width);
  return Math.min(maxLeft, Math.max(0, x));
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
  const [showVolume, setShowVolume] = useState(false);
  const [positionX, setPositionX] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const barRef = useRef(null);
  const dragStateRef = useRef(null);

  const hasCustomPosition = positionX !== null;

  useEffect(() => {
    if (!hasCustomPosition) return undefined;
    const handleResize = () => {
      const bar = barRef.current;
      if (!bar) return;
      const width = bar.getBoundingClientRect().width;
      setPositionX((prev) => (prev === null ? null : clampX(prev, width)));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [hasCustomPosition]);

  const handlePointerDown = (e) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.target instanceof Element && e.target.closest(INTERACTIVE_SELECTOR)) return;

    const bar = barRef.current;
    if (!bar) return;

    const rect = bar.getBoundingClientRect();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startLeft: rect.left,
      barWidth: rect.width,
    };
    bar.setPointerCapture?.(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const nextLeft = clampX(drag.startLeft + (e.clientX - drag.startClientX), drag.barWidth);
    setPositionX(nextLeft);
  };

  const endDrag = (e) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setIsDragging(false);
    if (barRef.current?.hasPointerCapture?.(e.pointerId)) {
      barRef.current.releasePointerCapture(e.pointerId);
    }
  };

  const handleSeek = (e) => {
    seekTo(parseFloat(e.target.value));
  };

  const handleSeekBackward10 = () => {
    seekTo(Math.max(0, (currentTime || 0) - 10));
  };

  const handleSeekForward10 = () => {
    const effectiveDuration =
      Number.isFinite(duration) && duration > 0
        ? duration
        : Number(currentTrack?.duration) > 0
          ? Number(currentTrack.duration)
          : Infinity;
    seekTo(Math.min(effectiveDuration, (currentTime || 0) + 10));
  };

  const formatTime = (time) => {
    if (!time || isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const effectiveDuration =
    Number.isFinite(duration) && duration > 0
      ? duration
      : Number(currentTrack?.duration) > 0
        ? Number(currentTrack.duration)
        : 0;

  return (
    <footer
      ref={barRef}
      className={`player-bar touch-pan-y select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      style={positionX !== null ? { left: `${positionX}px`, transform: 'none' } : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      {/* Left: Transport Controls */}
      <div className="dock-controls">
        <button
          type="button"
          className={`dock-btn text-[20px] ${isShuffle ? 'text-am-text' : 'text-zinc-500'}`}
          onClick={toggleShuffle}
          title="Shuffle"
          aria-label="Toggle shuffle"
          aria-pressed={isShuffle}
        >
          <i className="bi bi-shuffle" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dock-btn text-zinc-700"
          onClick={handleSeekBackward10}
          title="Seek 10 seconds backward"
          aria-label="Seek 10 seconds backward"
        >
          <SeekBackward10Icon size={20} />
        </button>
        <button
          type="button"
          className="dock-btn text-[23px] text-am-text"
          onClick={previousTrack}
          title="Previous track"
          aria-label="Previous track"
        >
          <i className="bi bi-rewind-fill" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dock-btn -mx-0.5 text-[33px] text-am-text"
          onClick={togglePlayPause}
          title={isPlaying ? 'Pause' : 'Play'}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          <i className={isPlaying ? 'bi bi-pause-fill' : 'bi bi-play-fill'} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dock-btn text-[23px] text-am-text"
          onClick={nextTrack}
          title="Next track"
          aria-label="Next track"
        >
          <i className="bi bi-fast-forward-fill" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="dock-btn text-zinc-700"
          onClick={handleSeekForward10}
          title="Seek 10 seconds forward"
          aria-label="Seek 10 seconds forward"
        >
          <SeekForward10Icon size={20} />
        </button>
        <button
          type="button"
          className={`dock-btn text-[20px] ${isRepeat ? 'text-am-text' : 'text-zinc-500'}`}
          onClick={toggleRepeat}
          title="Repeat"
          aria-label="Toggle repeat"
          aria-pressed={isRepeat}
        >
          <i className="bi bi-repeat" aria-hidden="true" />
        </button>
      </div>

      {/* Center: Album Art + Track Info */}
      <div className="dock-track">
        <button
          type="button"
          className={`dock-art -translate-y-0.5 border-0 p-0 ${
            currentTrack ? 'cursor-pointer' : 'cursor-default'
          }`}
          onClick={onOpenCurrentSong}
          disabled={!currentTrack}
          aria-label="Open current song"
          title={currentTrack ? 'Open current song' : 'Nothing is playing'}
        >
          {currentTrack?.thumbnailUrl ? (
            <img src={currentTrack.thumbnailUrl} alt={currentTrack.title} />
          ) : (
            <i className="bi bi-music-note-beamed text-[15px] text-am-text-secondary" aria-hidden="true" />
          )}
        </button>
        <div className="dock-info -translate-y-0.5">
          <span className="dock-title">
            {currentTrack ? currentTrack.title : 'Not Playing'}
            {currentTrack && <span className="dock-badge">E</span>}
          </span>
          <span className="dock-artist">
            {currentTrack ? (
              <ChannelLink
                name={currentTrack.artist}
                channelId={currentTrack.channelId}
                trackId={currentTrack.id}
                onOpenChannel={onOpenChannel}
              />
            ) : (
              ''
            )}
          </span>
        </div>

        {/* Ultra-thin Progress Line */}
        <div className="dock-progress-wrapper">
          <span className="dock-time dock-time-current">{formatTime(currentTime)}</span>
          <span className="dock-time dock-time-total">{formatTime(effectiveDuration)}</span>

          <div
            className="dock-progress-fill"
            style={{
              width: `${
                Number.isFinite(currentTime) && effectiveDuration > 0
                  ? (currentTime / effectiveDuration) * 100
                  : 0
              }%`,
            }}
          />
          <input
            type="range"
            aria-label="Track progress"
            min="0"
            max={effectiveDuration > 0 ? effectiveDuration : 100}
            value={Number.isFinite(currentTime) ? currentTime : 0}
            onChange={handleSeek}
            className="dock-progress-input"
          />
        </div>
      </div>

      {/* Right: Actions */}
      <div className="dock-actions">
        <button
          type="button"
          className={`dock-btn text-[17px] transition-all duration-300 ${
            isCurrentTrackLiked ? 'text-am-text' : 'text-zinc-500 hover:text-am-text'
          } ${showVolume ? 'pointer-events-none opacity-0 blur-[8px]' : !currentTrack ? 'pointer-events-none cursor-default opacity-35' : 'cursor-pointer opacity-100 hover:scale-115'}`}
          onClick={() => currentTrack && toggleLike(currentTrack)}
          disabled={!currentTrack}
          title={!currentTrack ? 'No song playing' : isCurrentTrackLiked ? 'Unlike' : 'Like'}
          aria-label={
            !currentTrack
              ? 'Like'
              : isCurrentTrackLiked
                ? `Unlike ${currentTrack.title || 'song'}`
                : `Like ${currentTrack.title || 'song'}`
          }
        >
          <i className={isCurrentTrackLiked ? 'bi bi-heart-fill' : 'bi bi-heart'} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`dock-btn text-[18px] transition-all duration-300 ${
            isQueueVisible ? 'text-am-text' : 'text-zinc-500'
          } ${showVolume ? 'pointer-events-none opacity-0 blur-[8px]' : 'opacity-100'}`}
          onClick={toggleQueue}
          aria-label="Open queue"
          aria-expanded={isQueueVisible}
          title="Open queue"
        >
          <i className="bi bi-list-ul" aria-hidden="true" />
        </button>

        {/* Volume icon and popup */}
        <div
          className="relative flex items-center"
          onMouseLeave={() => setShowVolume(false)}
        >
          {showVolume && (
            <div className="absolute top-1/2 -right-2 z-20 flex h-9 w-[140px] -translate-y-1/2 items-center rounded-[18px] border border-zinc-900/10 bg-white pr-3 pl-4 shadow-[0_8px_24px_rgba(15,23,42,0.14)]">
              <div className="relative h-1 flex-1 rounded-xs bg-zinc-900/15">
                <div
                  className="pointer-events-none absolute top-0 left-0 h-full rounded-xs bg-zinc-900"
                  style={{ width: `${volume}%` }}
                />
                <input
                  type="range"
                  aria-label="Volume"
                  min="0"
                  max="100"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="absolute -top-[7px] left-0 m-0 h-[18px] w-full cursor-pointer opacity-0"
                />
              </div>
              <button
                type="button"
                className={`dock-btn ml-3 text-[16px] ${volume === 0 ? 'text-zinc-400' : 'text-am-text'}`}
                onClick={toggleMute}
                aria-label={volume === 0 ? 'Unmute' : 'Mute'}
                title={volume === 0 ? 'Unmute' : 'Mute'}
              >
                <i
                  className={volume === 0 ? 'bi bi-volume-mute-fill' : 'bi bi-volume-up-fill'}
                  aria-hidden="true"
                />
              </button>
            </div>
          )}
          <button
            type="button"
            className="dock-btn text-[18px] text-zinc-500"
            onClick={() => setShowVolume((prev) => !prev)}
            aria-label="Volume controls"
            aria-expanded={showVolume}
            title="Volume"
          >
            <i
              className={volume === 0 ? 'bi bi-volume-mute-fill' : 'bi bi-volume-up-fill'}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </footer>
  );
};

export default PlayerBar;
