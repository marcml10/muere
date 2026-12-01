/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { apiFetch } from '../lib/api';

const STORAGE_KEY = 'muer_liked_songs';
const ARTISTS_STORAGE_KEY = 'muer_liked_artists';

const readStoredArray = (key, label) => {
  try {
    const stored = localStorage.getItem(key);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error(`[LikedContext] Failed to load ${label} from localStorage:`, e);
    return [];
  }
};

const normalizeArtistPayload = (artist) => ({
  id: String(artist.id),
  name: String(artist.name || 'Unknown artist').trim() || 'Unknown artist',
  thumbnailUrl: artist.thumbnailUrl ?? null,
  subscriberCount: Number.isFinite(Number(artist.subscriberCount))
    ? Math.max(0, Math.floor(Number(artist.subscriberCount)))
    : 0,
  uploadsPlaylistId: artist.uploadsPlaylistId ?? null,
});

const LikedContext = createContext();

export const LikedProvider = ({ children }) => {
  const { isAuthenticated, onSync } = useAuth();
  const [likedSongs, setLikedSongs] = useState(() => readStoredArray(STORAGE_KEY, 'liked songs'));
  const [likedArtists, setLikedArtists] = useState(() =>
    readStoredArray(ARTISTS_STORAGE_KEY, 'liked artists')
  );

  useEffect(
    () =>
      onSync((snapshot) => {
        if (snapshot?.likedSongs) {
          setLikedSongs(snapshot.likedSongs);
        }
        if (snapshot?.likedArtists) {
          setLikedArtists(snapshot.likedArtists);
        }
      }),
    [onSync]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(likedSongs));
    } catch (e) {
      console.error('[LikedContext] Failed to save liked songs to localStorage:', e);
    }
  }, [likedSongs]);

  useEffect(() => {
    try {
      localStorage.setItem(ARTISTS_STORAGE_KEY, JSON.stringify(likedArtists));
    } catch (e) {
      console.error('[LikedContext] Failed to save liked artists to localStorage:', e);
    }
  }, [likedArtists]);

  const toggleLike = useCallback(
    (track) => {
      if (!track || !track.id) return;
      const alreadyLiked = likedSongs.some((item) => item.id === track.id);

      setLikedSongs((prev) => {
        const exists = prev.some((item) => item.id === track.id);
        if (exists) {
          return prev.filter((item) => item.id !== track.id);
        }
        return [{ ...track, likedAt: new Date().toISOString() }, ...prev];
      });

      if (isAuthenticated) {
        if (alreadyLiked) {
          apiFetch(`/api/likes/${encodeURIComponent(track.id)}`, { method: 'DELETE' }).catch(
            (err) => console.error('[LikedContext] Failed to unlike track:', err)
          );
        } else {
          apiFetch('/api/likes', { method: 'POST', body: { track } }).catch((err) =>
            console.error('[LikedContext] Failed to like track:', err)
          );
        }
      }
    },
    [isAuthenticated, likedSongs]
  );

  const isLiked = useCallback(
    (trackId) => {
      if (!trackId) return false;
      return likedSongs.some((item) => item.id === trackId);
    },
    [likedSongs]
  );

  const removeLikedSong = useCallback(
    (trackId) => {
      if (!trackId) return;
      setLikedSongs((prev) => prev.filter((item) => item.id !== trackId));

      if (isAuthenticated) {
        apiFetch(`/api/likes/${encodeURIComponent(trackId)}`, { method: 'DELETE' }).catch((err) =>
          console.error('[LikedContext] Failed to remove liked track:', err)
        );
      }
    },
    [isAuthenticated]
  );

  const toggleLikeArtist = useCallback(
    (artist) => {
      if (!artist || !artist.id) return;
      const normalized = normalizeArtistPayload(artist);
      const alreadyLiked = likedArtists.some((item) => item.id === normalized.id);

      setLikedArtists((prev) => {
        const exists = prev.some((item) => item.id === normalized.id);
        if (exists) {
          return prev.filter((item) => item.id !== normalized.id);
        }
        return [{ ...normalized, likedAt: new Date().toISOString() }, ...prev];
      });

      if (isAuthenticated) {
        if (alreadyLiked) {
          apiFetch(`/api/liked-artists/${encodeURIComponent(normalized.id)}`, {
            method: 'DELETE',
          }).catch((err) => console.error('[LikedContext] Failed to unlike artist:', err));
        } else {
          apiFetch('/api/liked-artists', {
            method: 'POST',
            body: { artist: normalized },
          }).catch((err) => console.error('[LikedContext] Failed to like artist:', err));
        }
      }
    },
    [isAuthenticated, likedArtists]
  );

  const isArtistLiked = useCallback(
    (artistId) => {
      if (!artistId) return false;
      return likedArtists.some((item) => item.id === artistId);
    },
    [likedArtists]
  );

  const removeLikedArtist = useCallback(
    (artistId) => {
      if (!artistId) return;
      setLikedArtists((prev) => prev.filter((item) => item.id !== artistId));

      if (isAuthenticated) {
        apiFetch(`/api/liked-artists/${encodeURIComponent(artistId)}`, {
          method: 'DELETE',
        }).catch((err) => console.error('[LikedContext] Failed to remove liked artist:', err));
      }
    },
    [isAuthenticated]
  );

  return (
    <LikedContext.Provider
      value={{
        likedSongs,
        toggleLike,
        isLiked,
        removeLikedSong,
        likedArtists,
        toggleLikeArtist,
        isArtistLiked,
        removeLikedArtist,
      }}
    >
      {children}
    </LikedContext.Provider>
  );
};

export const useLiked = () => {
  const context = useContext(LikedContext);
  if (!context) {
    throw new Error('useLiked must be used within a LikedProvider');
  }
  return context;
};

export default LikedContext;
