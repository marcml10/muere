/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  authClient,
  completePendingAuth,
  getInitialAuthError,
  hasPendingAuthCallback,
  signInWithGoogle,
  signOutUser,
} from '../lib/authClient';
import { apiFetch } from '../lib/api';
import historyStorage from './historyStorage';
import { readPlaylistFolders, savePlaylistFolders } from './playlistStorage';

const LIKED_STORAGE_KEY = 'muer_liked_songs';
const LIKED_ARTISTS_STORAGE_KEY = 'muer_liked_artists';

const readLocalList = (key) => {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const { data: sessionData, isPending: isAuthLoading, refetch } = authClient.useSession();
  const user = sessionData?.user || null;
  const session = sessionData?.session || null;

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [authError, setAuthError] = useState(() => getInitialAuthError());
  const [isCompletingCallback, setIsCompletingCallback] = useState(() => hasPendingAuthCallback());
  const [syncedSnapshot, setSyncedSnapshot] = useState(null);
  const [isLoginDialogOpen, setIsLoginDialogOpen] = useState(() => Boolean(getInitialAuthError()));
  const lastSyncedUserIdRef = useRef(null);
  const syncListenersRef = useRef(new Set());

  useEffect(() => {
    if (!hasPendingAuthCallback()) return undefined;
    let active = true;
    completePendingAuth()
      .then((res) => {
        if (active && res?.exchanged) {
          return refetch();
        }
        return undefined;
      })
      .catch((error) => {
        if (!active) return;
        console.error('[Auth] Failed completing cross-domain sign-in:', error);
        setAuthError(error?.message || 'Unable to complete Google sign-in.');
        setIsLoginDialogOpen(true);
      })
      .finally(() => {
        if (active) {
          setIsCompletingCallback(false);
        }
      });

    return () => {
      active = false;
    };
  }, [refetch]);

  const onSync = useCallback((listener) => {
    syncListenersRef.current.add(listener);
    return () => {
      syncListenersRef.current.delete(listener);
    };
  }, []);

  const syncNow = useCallback(async () => {
    if (!user?.id) return null;
    setIsSyncing(true);
    setSyncError(null);
    try {
      const merged = await apiFetch('/api/sync', {
        method: 'POST',
        body: {
          likedSongs: readLocalList(LIKED_STORAGE_KEY),
          likedArtists: readLocalList(LIKED_ARTISTS_STORAGE_KEY),
          playlists: readPlaylistFolders(),
          history: historyStorage.get(),
        },
      });

      try {
        localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(merged.likedSongs || []));
        localStorage.setItem(
          LIKED_ARTISTS_STORAGE_KEY,
          JSON.stringify(merged.likedArtists || [])
        );
      } catch (e) {
        console.error('[Auth] Failed saving synced likes:', e);
      }
      savePlaylistFolders(merged.playlists || []);
      historyStorage.save(merged.history || []);

      const snapshot = { ...merged, syncedAt: Date.now() };
      setSyncedSnapshot(snapshot);
      syncListenersRef.current.forEach((listener) => listener(snapshot));
      return snapshot;
    } catch (error) {
      console.error('[Auth] Library sync failed:', error);
      setSyncError(error.message || 'Sync failed');
      return null;
    } finally {
      setIsSyncing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      lastSyncedUserIdRef.current = null;
      return;
    }
    if (lastSyncedUserIdRef.current === user.id) return;
    lastSyncedUserIdRef.current = user.id;
    void syncNow();
  }, [user?.id, syncNow]);

  const openLoginDialog = useCallback(() => {
    setSyncError(null);
    setAuthError(null);
    setIsLoginDialogOpen(true);
  }, []);

  const closeLoginDialog = useCallback(() => {
    setAuthError(null);
    setIsLoginDialogOpen(false);
  }, []);

  const handleSignInWithGoogle = useCallback(async () => {
    setSyncError(null);
    setAuthError(null);
    return signInWithGoogle();
  }, []);

  const handleSignOut = useCallback(async () => {
    setSyncError(null);
    setAuthError(null);
    await signOutUser();
    lastSyncedUserIdRef.current = null;
    setSyncedSnapshot(null);
    await refetch();
  }, [refetch]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAuthenticated: Boolean(user?.id),
        isAuthLoading: isAuthLoading || isCompletingCallback,
        isSyncing,
        syncError,
        authError,
        syncedSnapshot,
        isLoginDialogOpen: isLoginDialogOpen && !user?.id,
        openLoginDialog,
        closeLoginDialog,
        onSync,
        syncNow,
        signInWithGoogle: handleSignInWithGoogle,
        signOut: handleSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};

export default AuthContext;
