import { useCallback, useEffect, useRef, useState } from 'react';
import Sidebar from '../components/Sidebar';
import MainContent from '../components/MainContent';
import PlayerBar from '../components/PlayerBar';
import SearchPage from './SearchPage';
import SettingsPage from './SettingsPage';
import LikedSongsPage from './LikedSongsPage';
import PlaylistsPage from './PlaylistsPage';
import ProfilePage from './ProfilePage';
import CurrentSongPage from './currentSong';
import { AuthProvider } from '../playback/AuthContext';
import { HistoryProvider } from '../playback/HistoryContext';
import { PlaybackProvider } from '../playback/playBack';
import { QueueProvider } from '../playback/QueueContext';
import { LikedProvider } from '../playback/LikedContext';
import { PlaylistsProvider } from '../playback/PlaylistsContext';
import YoutubePlayer from '../playback/youtubePlayer';
import QueuePanel from '../components/QueuePanel';
import LoginDialog from '../components/LoginDialog';
import './HomePage.css';

const BASE_VIEWS = ['home', 'search', 'profile', 'settings', 'liked', 'playlists'];
const VALID_VIEWS = [...BASE_VIEWS, 'currentSong'];

const viewToHash = (view) => `#${view === 'currentSong' ? 'now-playing' : view}`;

const hashToView = (hash) => {
  const cleaned = String(hash || '').replace(/^#/, '');
  if (cleaned === 'now-playing') return 'currentSong';
  return VALID_VIEWS.includes(cleaned) ? cleaned : null;
};

const createNavState = (overrides = {}) => ({
  __muer: true,
  depth: 0,
  view: 'home',
  previousView: 'home',
  searchArtist: null,
  artistTab: 'songs',
  artistPlaylist: null,
  playlistFolderId: null,
  ...overrides,
});

const getInitialNavState = () => {
  if (typeof window !== 'undefined' && window.history.state?.__muer) {
    return createNavState(window.history.state);
  }

  let savedView = 'home';
  let savedPrevious = 'home';
  try {
    const hashView = typeof window !== 'undefined' ? hashToView(window.location.hash) : null;
    const storedView = localStorage.getItem('muer_current_view');
    const storedPrevious = localStorage.getItem('muer_current_song_previous_view');
    if (hashView) {
      savedView = hashView;
    } else if (VALID_VIEWS.includes(storedView)) {
      savedView = storedView;
    }
    if (BASE_VIEWS.includes(storedPrevious)) {
      savedPrevious = storedPrevious;
    } else if (BASE_VIEWS.includes(savedView)) {
      savedPrevious = savedView;
    }
  } catch {
    // Ignore storage read errors
  }

  return createNavState({
    depth: savedView === 'home' ? 0 : 1,
    view: savedView,
    previousView: savedView === 'currentSong' ? savedPrevious : savedView,
  });
};

const HomePage = () => {
  const [navState, setNavState] = useState(getInitialNavState);
  const navStateRef = useRef(navState);

  useEffect(() => {
    navStateRef.current = navState;
  }, [navState]);

  // Seed browser history on initial load & synchronize back/forward navigation
  useEffect(() => {
    if (!window.history.state?.__muer) {
      const initial = navStateRef.current;
      const baseUrl = `${window.location.pathname}${window.location.search}`;
      if (initial.view !== 'home') {
        const rootEntry = createNavState({ depth: 0, view: 'home', previousView: 'home' });
        window.history.replaceState(rootEntry, '', `${baseUrl}${viewToHash('home')}`);
        window.history.pushState(initial, '', `${baseUrl}${viewToHash(initial.view)}`);
      } else {
        window.history.replaceState(initial, '', `${baseUrl}${viewToHash('home')}`);
      }
    }

    const handlePopState = (event) => {
      if (event.state?.__muer) {
        const restored = createNavState(event.state);
        navStateRef.current = restored;
        setNavState(restored);
        return;
      }
      const hashView = hashToView(window.location.hash);
      if (hashView) {
        const fallback = createNavState({
          view: hashView,
          previousView: hashView === 'currentSong' ? navStateRef.current.previousView : hashView,
        });
        navStateRef.current = fallback;
        setNavState(fallback);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('muer_current_view', navState.view);
      localStorage.setItem('muer_current_song_previous_view', navState.previousView);
    } catch (error) {
      console.error('[Navigation] Failed to save current page:', error);
    }
  }, [navState.view, navState.previousView]);

  const pushNavState = useCallback((updater) => {
    const prev = navStateRef.current;
    const partial = typeof updater === 'function' ? updater(prev) : updater;
    const next = createNavState({
      ...prev,
      ...partial,
      depth: prev.depth + 1,
    });
    const baseUrl = `${window.location.pathname}${window.location.search}`;
    window.history.pushState(next, '', `${baseUrl}${viewToHash(next.view)}`);
    navStateRef.current = next;
    setNavState(next);
  }, []);

  const replaceNavState = useCallback((updater) => {
    const prev = navStateRef.current;
    const partial = typeof updater === 'function' ? updater(prev) : updater;
    const next = createNavState({
      ...prev,
      ...partial,
      depth: prev.depth,
    });
    const baseUrl = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(next, '', `${baseUrl}${viewToHash(next.view)}`);
    navStateRef.current = next;
    setNavState(next);
  }, []);

  const goBackOrFallback = useCallback(
    (fallbackPartial) => {
      if (navStateRef.current.depth > 0) {
        window.history.back();
        return;
      }
      replaceNavState(fallbackPartial);
    },
    [replaceNavState]
  );

  const changeView = useCallback(
    (view) => {
      const prev = navStateRef.current;
      const hasSubView = Boolean(prev.searchArtist || prev.artistPlaylist || prev.playlistFolderId);
      if (prev.view === view && !hasSubView) return;

      pushNavState({
        view,
        previousView: view === 'currentSong' ? prev.previousView : view,
        searchArtist: null,
        artistTab: 'songs',
        artistPlaylist: null,
        playlistFolderId: null,
      });
    },
    [pushNavState]
  );

  const openCurrentSong = useCallback(() => {
    const prev = navStateRef.current;
    if (prev.view === 'currentSong') return;
    pushNavState({
      view: 'currentSong',
      previousView: prev.view === 'currentSong' ? prev.previousView : prev.view,
    });
  }, [pushNavState]);

  const closeCurrentSong = useCallback(() => {
    const prev = navStateRef.current;
    if (prev.view !== 'currentSong') return;
    goBackOrFallback({ view: prev.previousView });
  }, [goBackOrFallback]);

  const openChannel = useCallback(
    (target) => {
      if (!target) return;
      const channelObj = target.id
        ? target
        : {
            id: target.channelId || null,
            name: target.name || 'Artist',
            trackId: target.trackId || null,
          };
      if (!channelObj.id && !channelObj.trackId && !channelObj.name) return;

      const prev = navStateRef.current;
      const sameTarget =
        prev.view === 'search' &&
        prev.searchArtist &&
        ((channelObj.id && prev.searchArtist.id === channelObj.id) ||
          (!channelObj.id &&
            channelObj.trackId &&
            prev.searchArtist.trackId === channelObj.trackId));
      if (sameTarget && !prev.artistPlaylist) return;

      pushNavState({
        view: 'search',
        previousView: prev.view === 'currentSong' ? prev.previousView : prev.view,
        searchArtist: channelObj,
        artistTab: 'songs',
        artistPlaylist: null,
        playlistFolderId: null,
      });
    },
    [pushNavState]
  );

  const handleSelectArtist = useCallback(
    (artist) => {
      if (!artist) {
        replaceNavState({ searchArtist: null, artistTab: 'songs', artistPlaylist: null });
        return;
      }
      pushNavState({
        view: 'search',
        previousView: 'search',
        searchArtist: artist,
        artistTab: 'songs',
        artistPlaylist: null,
      });
    },
    [pushNavState, replaceNavState]
  );

  const handleBackFromArtist = useCallback(() => {
    const prev = navStateRef.current;
    if (prev.searchArtist && !prev.artistPlaylist && prev.depth > 0) {
      window.history.back();
      return;
    }
    replaceNavState({ searchArtist: null, artistTab: 'songs', artistPlaylist: null });
  }, [replaceNavState]);

  const handleChangeArtistTab = useCallback(
    (tab) => {
      replaceNavState({ artistTab: tab, artistPlaylist: null });
    },
    [replaceNavState]
  );

  const handleSelectArtistPlaylist = useCallback(
    (playlist) => {
      pushNavState({
        view: 'search',
        previousView: 'search',
        artistTab: 'playlists',
        artistPlaylist: playlist,
      });
    },
    [pushNavState]
  );

  const handleBackFromArtistPlaylist = useCallback(() => {
    const prev = navStateRef.current;
    if (prev.artistPlaylist && prev.depth > 0) {
      window.history.back();
      return;
    }
    replaceNavState({ artistPlaylist: null });
  }, [replaceNavState]);

  const handleSelectPlaylistFolder = useCallback(
    (folderId, options = {}) => {
      if (options.replace) {
        replaceNavState({ playlistFolderId: folderId });
        return;
      }
      const prev = navStateRef.current;
      if (folderId === null && prev.playlistFolderId !== null && prev.depth > 0) {
        window.history.back();
        return;
      }
      if (prev.playlistFolderId === folderId) return;
      pushNavState({
        view: 'playlists',
        previousView: 'playlists',
        playlistFolderId: folderId,
      });
    },
    [pushNavState, replaceNavState]
  );

  const [pendingSearch, setPendingSearch] = useState(null);

  const handleTriggerSearch = useCallback(
    (query) => {
      const trimmed = String(query || '').trim();
      if (!trimmed) {
        changeView('search');
        return;
      }
      setPendingSearch({ id: Date.now(), query: trimmed });
      changeView('search');
    },
    [changeView]
  );

  const consumePendingSearch = useCallback(() => {
    setPendingSearch(null);
  }, []);

  const currentView = navState.view;
  const activeBaseView = currentView === 'currentSong' ? navState.previousView : currentView;
  const canGoBack = navState.depth > 0 || activeBaseView !== 'home';

  const handlePageBack = useCallback(() => {
    goBackOrFallback({
      view: 'home',
      previousView: 'home',
      searchArtist: null,
      artistTab: 'songs',
      artistPlaylist: null,
      playlistFolderId: null,
    });
  }, [goBackOrFallback]);

  return (
    <AuthProvider>
      <HistoryProvider>
        <PlaybackProvider>
          <QueueProvider>
            <LikedProvider>
              <PlaylistsProvider>
                <div className={`muer-shell${currentView === 'currentSong' ? ' muer-shell--fullscreen' : ''}`}>
                  {/* Hidden YouTube Audio Engine */}
                  <YoutubePlayer />

                  {/* Sidebar (Desktop) & Bottom Tab Bar (Mobile) */}
                  {currentView !== 'currentSong' && (
                    <Sidebar
                      currentView={currentView}
                      setCurrentView={changeView}
                      selectedFolderId={navState.playlistFolderId}
                      onSelectFolder={handleSelectPlaylistFolder}
                      onOpenChannel={openChannel}
                    />
                  )}

                  {/* Dynamic Content View */}
                  {activeBaseView === 'home' && (
                    <MainContent
                      onNavigate={changeView}
                      onOpenChannel={openChannel}
                      onTriggerSearch={handleTriggerSearch}
                      onSelectFolder={handleSelectPlaylistFolder}
                      onBack={handlePageBack}
                      canGoBack={canGoBack}
                    />
                  )}
                  {activeBaseView === 'search' && (
                    <SearchPage
                      selectedArtist={navState.searchArtist}
                      artistTab={navState.artistTab}
                      selectedArtistPlaylist={navState.artistPlaylist}
                      onSelectArtist={handleSelectArtist}
                      onBackFromArtist={handleBackFromArtist}
                      onChangeArtistTab={handleChangeArtistTab}
                      onSelectArtistPlaylist={handleSelectArtistPlaylist}
                      onBackFromArtistPlaylist={handleBackFromArtistPlaylist}
                      onOpenChannel={openChannel}
                      initialSearch={pendingSearch}
                      onConsumeInitialSearch={consumePendingSearch}
                      onBack={handlePageBack}
                      canGoBack={canGoBack}
                    />
                  )}
                  {activeBaseView === 'profile' && (
                    <ProfilePage
                      onTriggerSearch={handleTriggerSearch}
                      onNavigate={changeView}
                      onBack={handlePageBack}
                      canGoBack={canGoBack}
                    />
                  )}
                  {activeBaseView === 'settings' && (
                    <SettingsPage onBack={handlePageBack} canGoBack={canGoBack} />
                  )}
                  {activeBaseView === 'liked' && (
                    <LikedSongsPage
                      onOpenChannel={openChannel}
                      onBack={handlePageBack}
                      canGoBack={canGoBack}
                    />
                  )}
                  {activeBaseView === 'playlists' && (
                    <PlaylistsPage
                      selectedFolderId={navState.playlistFolderId}
                      onSelectFolder={handleSelectPlaylistFolder}
                      onOpenChannel={openChannel}
                      onBack={handlePageBack}
                      canGoBack={canGoBack}
                    />
                  )}
                  {currentView === 'currentSong' && (
                    <CurrentSongPage onBack={closeCurrentSong} onOpenChannel={openChannel} />
                  )}

                  {/* Bottom Player */}
                  {currentView !== 'currentSong' && (
                    <PlayerBar
                      onOpenCurrentSong={openCurrentSong}
                      onOpenChannel={openChannel}
                    />
                  )}

                  {/* Queue Slide-out Panel */}
                  <QueuePanel onOpenChannel={openChannel} />

                  {/* Sign-In Dialog Overlay */}
                  <LoginDialog />
                </div>
              </PlaylistsProvider>
            </LikedProvider>
          </QueueProvider>
        </PlaybackProvider>
      </HistoryProvider>
    </AuthProvider>
  );
};

export default HomePage;
