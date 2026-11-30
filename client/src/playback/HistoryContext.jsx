/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useContext, useCallback, useEffect } from 'react';
import historyStorage from './historyStorage';
import { useAuth } from './AuthContext';
import { apiFetch } from '../lib/api';

export const HistoryContext = createContext();

export const HistoryProvider = ({ children }) => {
  const { isAuthenticated, onSync } = useAuth();
  const [history, setHistory] = useState(() => historyStorage.get());

  useEffect(
    () =>
      onSync((snapshot) => {
        if (snapshot?.history) {
          setHistory(snapshot.history);
        }
      }),
    [onSync]
  );

  const recordTrack = useCallback(
    (track, event = 'play') => {
      if (!track || !track.id) return;
      const updated = historyStorage.addTrack(track);
      setHistory(updated);

      if (isAuthenticated) {
        apiFetch('/api/history', {
          method: 'POST',
          body: { track, event },
        }).catch((err) => console.error('[HistoryContext] Failed to record history:', err));
      }
    },
    [isAuthenticated]
  );

  const addToHistory = recordTrack;

  const removeTrack = useCallback(
    (trackId) => {
      if (!trackId) return;
      const updated = historyStorage.removeTrack(trackId);
      setHistory(updated);

      if (isAuthenticated) {
        apiFetch(`/api/history/${encodeURIComponent(trackId)}`, { method: 'DELETE' }).catch(
          (err) => console.error('[HistoryContext] Failed to remove history item:', err)
        );
      }
    },
    [isAuthenticated]
  );

  const clearHistory = useCallback(() => {
    historyStorage.clear();
    setHistory([]);

    if (isAuthenticated) {
      apiFetch('/api/history', { method: 'DELETE' }).catch((err) =>
        console.error('[HistoryContext] Failed to clear history:', err)
      );
    }
  }, [isAuthenticated]);

  return (
    <HistoryContext.Provider
      value={{
        history,
        recordTrack,
        addToHistory,
        removeTrack,
        clearHistory,
      }}
    >
      {children}
    </HistoryContext.Provider>
  );
};

export const useHistory = () => {
  const context = useContext(HistoryContext);
  if (!context) {
    throw new Error('useHistory must be used within a HistoryProvider');
  }
  return context;
};

export default HistoryContext;
