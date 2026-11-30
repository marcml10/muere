/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { apiFetch } from '../lib/api';

const STORAGE_KEY = 'muer_liked_songs';

const LikedContext = createContext();

export const LikedProvider = ({ children }) => {
  const { isAuthenticated, onSync } = useAuth();
  const [likedSongs, setLikedSongs] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      console.error('[LikedContext] Failed to load liked songs from localStorage:', e);
      return [];
    }
  });

  useEffect(
    () =>
      onSync((snapshot) => {
        if (snapshot?.likedSongs) {
          setLikedSongs(snapshot.likedSongs);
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

  return (
    <LikedContext.Provider value={{ likedSongs, toggleLike, isLiked, removeLikedSong }}>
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
