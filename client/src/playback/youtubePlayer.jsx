import { useCallback, useEffect, useRef, useState } from 'react';
import { usePlayback } from './playBack';
import { useQueue } from './QueueContext';

const INITIAL_PACKET_TIMEOUT_MS = 3000;
const PACKET_STALL_TIMEOUT_MS = 2500;
const PACKET_CHECK_INTERVAL_MS = 500;
const USER_PAUSE_GRACE_MS = 500;
const YOUTUBE_IFRAME_ORIGINS = new Set([
  'https://www.youtube.com',
  'https://www.youtube-nocookie.com',
]);

const parseYouTubePacket = (rawData) => {
  let payload = rawData;
  if (typeof payload === 'string') {
    if (!payload.startsWith('{')) return null;
    try {
      payload = JSON.parse(payload);
    } catch {
      return null;
    }
  }
  return payload && typeof payload === 'object' ? payload : null;
};

const OFFSCREEN_PLAYER_STYLE = {
  position: 'fixed',
  left: '-9999px',
  top: 0,
  width: '240px',
  height: '135px',
  opacity: 0.01,
  pointerEvents: 'none',
  overflow: 'hidden',
};

const YoutubePlayer = () => {
  const {
    currentTrack,
    isPlaying,
    setIsPlaying,
    currentTime,
    duration,
    setCurrentTime,
    setDuration,
    seekTo,
    seekToTime,
    setSeekToTime,
    volume,
  } = usePlayback();
  const { nextTrack, previousTrack } = useQueue();

  const playerRef = useRef(null);
  const nextTrackRef = useRef(nextTrack);
  const previousTrackRef = useRef(previousTrack);
  const isPlayingRef = useRef(isPlaying);
  const currentTimeRef = useRef(currentTime);
  const durationRef = useRef(duration);
  const seekToRef = useRef(seekTo);
  const setIsPlayingRef = useRef(setIsPlaying);
  const loadedTrackIdRef = useRef(null);
  const autoPausedRef = useRef(false);
  const syncedPlayingRef = useRef(null);
  const userPausedAtRef = useRef(0);
  const lastPacketAtRef = useRef(0);
  const hasActivePacketRef = useRef(false);
  const lastIframeTimeRef = useRef(null);
  const lastIframeStateRef = useRef(null);
  const lastPolledTimeRef = useRef(null);

  const [apiReady, setApiReady] = useState(() =>
    Boolean(typeof window !== 'undefined' && window.YT && window.YT.Player)
  );
  const [playerLoaded, setPlayerLoaded] = useState(false);

  const syncPlayingFromIframe = useCallback((nextPlaying, { autoPaused = false } = {}) => {
    autoPausedRef.current = nextPlaying ? false : autoPaused;
    if (isPlayingRef.current === nextPlaying) return;
    syncedPlayingRef.current = nextPlaying;
    isPlayingRef.current = nextPlaying;
    setIsPlayingRef.current?.(nextPlaying);
  }, []);

  const markActivePacket = useCallback(() => {
    lastPacketAtRef.current = Date.now();
    hasActivePacketRef.current = true;
    if (
      !isPlayingRef.current &&
      (autoPausedRef.current || Date.now() - userPausedAtRef.current > USER_PAUSE_GRACE_MS)
    ) {
      syncPlayingFromIframe(true);
    }
  }, [syncPlayingFromIframe]);

  useEffect(() => {
    nextTrackRef.current = nextTrack;
  }, [nextTrack]);

  useEffect(() => {
    previousTrackRef.current = previousTrack;
  }, [previousTrack]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    seekToRef.current = seekTo;
  }, [seekTo]);

  useEffect(() => {
    setIsPlayingRef.current = setIsPlaying;
  }, [setIsPlaying]);

  // Sync volume
  useEffect(() => {
    if (playerRef.current && typeof playerRef.current.setVolume === 'function') {
      playerRef.current.setVolume(volume);
    }
  }, [volume, playerLoaded]);

  // 1. Load the YouTube Iframe API asynchronously
  useEffect(() => {
    if (apiReady) return undefined;

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      setApiReady(true);
    };

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    }

    return undefined;
  }, [apiReady]);

  // 2. Initialize the player or load a new video when currentTrack changes
  useEffect(() => {
    if (!apiReady || !currentTrack) return;

    hasActivePacketRef.current = false;
    lastIframeTimeRef.current = null;
    lastIframeStateRef.current = null;
    lastPolledTimeRef.current = null;
    lastPacketAtRef.current = Date.now();
    autoPausedRef.current = false;

    if (!playerRef.current) {
      loadedTrackIdRef.current = currentTrack.id;
      playerRef.current = new window.YT.Player('youtube-player', {
        height: '135',
        width: '240',
        videoId: currentTrack.id,
        playerVars: {
          autoplay: isPlayingRef.current ? 1 : 0,
          controls: 0,
          disablekb: 1,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            setPlayerLoaded(true);
            if (currentTimeRef.current > 0) {
              event.target.seekTo(currentTimeRef.current, true);
            }
            if (isPlayingRef.current) {
              event.target.playVideo();
            }
          },
          onStateChange: (event) => {
            const state = event.data;
            lastIframeStateRef.current = state;

            if (state === window.YT.PlayerState.ENDED) {
              nextTrackRef.current?.();
              return;
            }
            if (state === window.YT.PlayerState.PLAYING) {
              markActivePacket();
              return;
            }
            if (
              state === window.YT.PlayerState.PAUSED &&
              !document.hidden &&
              isPlayingRef.current
            ) {
              syncPlayingFromIframe(false, { autoPaused: true });
              return;
            }
            // Recover playback if a browser throttles/pauses the hidden tab or queues in CUED state
            if (
              isPlayingRef.current &&
              (state === window.YT.PlayerState.CUED ||
                (document.hidden && state === window.YT.PlayerState.PAUSED))
            ) {
              event.target.playVideo();
            }
          },
          onError: () => {
            lastIframeStateRef.current = null;
            if (isPlayingRef.current) {
              syncPlayingFromIframe(false, { autoPaused: true });
            }
          },
        },
      });
    } else if (loadedTrackIdRef.current !== currentTrack.id) {
      loadedTrackIdRef.current = currentTrack.id;
      if (isPlayingRef.current) {
        playerRef.current.loadVideoById(currentTrack.id);
      } else {
        playerRef.current.cueVideoById(currentTrack.id);
      }
    }
  }, [currentTrack, apiReady, markActivePacket, syncPlayingFromIframe]);

  // 3. React to Play/Pause toggles from the UI or MediaSession
  useEffect(() => {
    if (syncedPlayingRef.current === isPlaying) {
      syncedPlayingRef.current = null;
      return;
    }
    syncedPlayingRef.current = null;

    if (isPlaying) {
      autoPausedRef.current = false;
      lastPacketAtRef.current = Date.now();
    } else {
      userPausedAtRef.current = Date.now();
      lastIframeStateRef.current = null;
    }

    if (playerLoaded && playerRef.current && typeof playerRef.current.playVideo === 'function') {
      if (isPlaying) {
        playerRef.current.playVideo();
      } else {
        playerRef.current.pauseVideo();
      }
    }
  }, [isPlaying, playerLoaded]);

  // 3b. Listen for YouTube iframe packets and auto-pause UI when no packets arrive
  useEffect(() => {
    const handleMessage = (event) => {
      const iframeWin = playerRef.current?.getIframe?.()?.contentWindow;
      if (iframeWin) {
        if (event.source !== iframeWin) return;
      } else if (!YOUTUBE_IFRAME_ORIGINS.has(event.origin)) {
        return;
      }

      const payload = parseYouTubePacket(event.data);
      if (!payload) return;

      if (payload.event === 'onError') {
        lastIframeStateRef.current = null;
        if (isPlayingRef.current) {
          syncPlayingFromIframe(false, { autoPaused: true });
        }
        return;
      }

      if (payload.event === 'onStateChange') {
        const state = payload.info;
        if (typeof state === 'number') {
          lastIframeStateRef.current = state;
          if (state === 1) {
            markActivePacket();
          }
        }
        return;
      }

      if (payload.event === 'infoDelivery' || payload.event === 'initialDelivery') {
        const info = payload.info;
        if (!info || typeof info !== 'object') return;

        if (typeof info.playerState === 'number') {
          lastIframeStateRef.current = info.playerState;
        }

        const hasNewTime = typeof info.currentTime === 'number' && Number.isFinite(info.currentTime);
        const prevTime = lastIframeTimeRef.current;
        const timeAdvanced =
          hasNewTime && prevTime !== null && Math.abs(info.currentTime - prevTime) > 0.001;
        if (hasNewTime) {
          lastIframeTimeRef.current = info.currentTime;
        }

        if (info.playerState === 1 || (lastIframeStateRef.current === 1 && timeAdvanced)) {
          markActivePacket();
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [markActivePacket, syncPlayingFromIframe]);

  useEffect(() => {
    if (!isPlaying || !currentTrack) return undefined;

    lastPacketAtRef.current = Date.now();
    const interval = setInterval(() => {
      if (document.hidden || !isPlayingRef.current) return;

      const timeoutMs = hasActivePacketRef.current
        ? PACKET_STALL_TIMEOUT_MS
        : INITIAL_PACKET_TIMEOUT_MS;

      if (Date.now() - lastPacketAtRef.current >= timeoutMs) {
        syncPlayingFromIframe(false, { autoPaused: true });
      }
    }, PACKET_CHECK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isPlaying, currentTrack, syncPlayingFromIframe]);

  // 4. Keep playback active across tab switches / window minimize & re-sync time on return
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        lastPacketAtRef.current = Date.now();
      }

      const player = playerRef.current;
      if (!player || !playerLoaded) return;

      if (isPlayingRef.current && typeof player.getPlayerState === 'function') {
        const state = player.getPlayerState();
        if (
          state !== window.YT.PlayerState.PLAYING &&
          state !== window.YT.PlayerState.BUFFERING
        ) {
          player.playVideo();
        }
      }

      if (!document.hidden && typeof player.getCurrentTime === 'function') {
        const cTime = player.getCurrentTime();
        const dur = player.getDuration();
        if (Number.isFinite(cTime)) setCurrentTime(cTime);
        if (Number.isFinite(dur) && dur > 0) setDuration(dur);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [playerLoaded, setCurrentTime, setDuration]);

  // 5. Register MediaSession metadata & OS/background transport controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return undefined;
    const { mediaSession } = navigator;

    if (currentTrack && typeof window.MediaMetadata === 'function') {
      mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.title || 'Unknown title',
        artist: currentTrack.artist || 'Unknown artist',
        artwork: currentTrack.thumbnailUrl
          ? [{ src: currentTrack.thumbnailUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
    } else {
      mediaSession.metadata = null;
    }

    mediaSession.playbackState = currentTrack ? (isPlaying ? 'playing' : 'paused') : 'none';
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return undefined;
    const { mediaSession } = navigator;

    const handlers = [
      [
        'play',
        () => {
          autoPausedRef.current = false;
          syncedPlayingRef.current = true;
          lastPacketAtRef.current = Date.now();
          isPlayingRef.current = true;
          setIsPlayingRef.current?.(true);
          playerRef.current?.playVideo?.();
        },
      ],
      [
        'pause',
        () => {
          autoPausedRef.current = false;
          syncedPlayingRef.current = false;
          userPausedAtRef.current = Date.now();
          lastIframeStateRef.current = null;
          isPlayingRef.current = false;
          setIsPlayingRef.current?.(false);
          playerRef.current?.pauseVideo?.();
        },
      ],
      ['previoustrack', () => previousTrackRef.current?.()],
      ['nexttrack', () => nextTrackRef.current?.()],
      [
        'seekto',
        (details) => {
          if (typeof details.seekTime === 'number') {
            seekToRef.current?.(details.seekTime);
          }
        },
      ],
      [
        'seekbackward',
        (details) => {
          const offset = details.seekOffset || 10;
          seekToRef.current?.(Math.max(0, (currentTimeRef.current || 0) - offset));
        },
      ],
      [
        'seekforward',
        (details) => {
          const offset = details.seekOffset || 10;
          const maxDur = durationRef.current > 0 ? durationRef.current : Infinity;
          seekToRef.current?.(Math.min(maxDur, (currentTimeRef.current || 0) + offset));
        },
      ],
    ];

    handlers.forEach(([action, handler]) => {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported MediaSession action in older browsers
      }
    });

    return () => {
      handlers.forEach(([action]) => {
        try {
          mediaSession.setActionHandler(action, null);
        } catch {
          // Ignore cleanup errors
        }
      });
    };
  }, []);

  // 6. Progress Tracking
  useEffect(() => {
    let interval;
    if (isPlaying && playerLoaded && playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
      interval = setInterval(() => {
        const cTime = playerRef.current.getCurrentTime();
        const dur = playerRef.current.getDuration();
        if (cTime !== undefined) setCurrentTime(cTime);
        if (dur !== undefined) setDuration(dur);

        const playerState =
          typeof playerRef.current.getPlayerState === 'function'
            ? playerRef.current.getPlayerState()
            : null;
        if (
          playerState === window.YT?.PlayerState?.PLAYING &&
          Number.isFinite(cTime) &&
          lastPolledTimeRef.current !== null &&
          Math.abs(cTime - lastPolledTimeRef.current) > 0.001
        ) {
          markActivePacket();
        }
        if (Number.isFinite(cTime)) {
          lastPolledTimeRef.current = cTime;
        }
      }, 500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, playerLoaded, setCurrentTime, setDuration, markActivePacket]);

  // 7. Seek Logic
  useEffect(() => {
    if (seekToTime !== null && playerRef.current && typeof playerRef.current.seekTo === 'function') {
      lastPacketAtRef.current = Date.now();
      lastIframeTimeRef.current = null;
      lastPolledTimeRef.current = null;
      playerRef.current.seekTo(seekToTime, true);
      if (isPlayingRef.current && typeof playerRef.current.playVideo === 'function') {
        playerRef.current.playVideo();
      }
      setSeekToTime(null);
    }
  }, [seekToTime, setSeekToTime]);

  return (
    <div style={OFFSCREEN_PLAYER_STYLE} aria-hidden="true">
      {/* Offscreen non-zero container prevents browser display:none / 0x0 background throttling */}
      <div id="youtube-player" />
    </div>
  );
};

export default YoutubePlayer;
