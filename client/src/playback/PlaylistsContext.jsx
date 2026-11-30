/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { apiFetch } from '../lib/api';
import {
  appendSongToFolder,
  readPlaylistFolders,
  savePlaylistFolders,
} from './playlistStorage';

const PlaylistsContext = createContext(null);

const generateId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const PlaylistsProvider = ({ children }) => {
  const { isAuthenticated, onSync } = useAuth();
  const [folders, setFolders] = useState(readPlaylistFolders);

  useEffect(
    () =>
      onSync((snapshot) => {
        if (snapshot?.playlists) {
          setFolders(snapshot.playlists);
        }
      }),
    [onSync]
  );

  const createFolder = useCallback(
    (name) => {
      const trimmed = String(name || '').trim();
      if (!trimmed) return null;

      const newFolder = {
        id: generateId(),
        name: trimmed,
        createdAt: new Date().toISOString(),
        songs: [],
      };

      setFolders((prev) => {
        const next = [newFolder, ...prev];
        savePlaylistFolders(next);
        return next;
      });

      if (isAuthenticated) {
        apiFetch('/api/playlists', {
          method: 'POST',
          body: { id: newFolder.id, name: newFolder.name },
        }).catch((err) => console.error('[Playlists] Failed creating folder:', err));
      }

      return newFolder;
    },
    [isAuthenticated]
  );

  const deleteFolder = useCallback(
    (folderId) => {
      if (!folderId) return;
      setFolders((prev) => {
        const next = prev.filter((f) => f.id !== folderId);
        savePlaylistFolders(next);
        return next;
      });

      if (isAuthenticated) {
        apiFetch(`/api/playlists/${encodeURIComponent(folderId)}`, {
          method: 'DELETE',
        }).catch((err) => console.error('[Playlists] Failed deleting folder:', err));
      }
    },
    [isAuthenticated]
  );

  const addSongToFolder = useCallback(
    (folderId, song) => {
      if (!folderId || !song?.id) return;
      setFolders((prev) => appendSongToFolder(prev, folderId, song));

      if (isAuthenticated) {
        apiFetch(`/api/playlists/${encodeURIComponent(folderId)}/tracks`, {
          method: 'POST',
          body: { track: song },
        }).catch((err) => console.error('[Playlists] Failed adding track:', err));
      }
    },
    [isAuthenticated]
  );

  const removeSongFromFolder = useCallback(
    (folderId, trackId) => {
      if (!folderId || !trackId) return;
      setFolders((prev) => {
        const next = prev.map((folder) => {
          if (folder.id !== folderId) return folder;
          const songs = Array.isArray(folder.songs) ? folder.songs : [];
          return { ...folder, songs: songs.filter((s) => s.id !== trackId) };
        });
        savePlaylistFolders(next);
        return next;
      });

      if (isAuthenticated) {
        apiFetch(
          `/api/playlists/${encodeURIComponent(folderId)}/tracks/${encodeURIComponent(trackId)}`,
          { method: 'DELETE' }
        ).catch((err) => console.error('[Playlists] Failed removing track:', err));
      }
    },
    [isAuthenticated]
  );

  return (
    <PlaylistsContext.Provider
      value={{
        folders,
        createFolder,
        deleteFolder,
        addSongToFolder,
        removeSongFromFolder,
      }}
    >
      {children}
    </PlaylistsContext.Provider>
  );
};

export const usePlaylists = () => {
  const context = useContext(PlaylistsContext);
  if (!context) {
    throw new Error('usePlaylists must be used within a PlaylistsProvider');
  }
  return context;
};

export default PlaylistsContext;
