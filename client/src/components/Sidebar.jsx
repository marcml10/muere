import { useState } from 'react';
import { useAuth } from '../playback/AuthContext';
import { useLiked } from '../playback/LikedContext';
import { usePlaylists } from '../playback/PlaylistsContext';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: 'bi-house-door', activeIcon: 'bi-house-door-fill', iconSize: 'text-sm' },
  { id: 'search', label: 'Search', icon: 'bi-search', activeIcon: 'bi-search', iconSize: 'text-[13px]' },
  { id: 'liked', label: 'Liked', icon: 'bi-heart', activeIcon: 'bi-heart-fill', iconSize: 'text-sm' },
  { id: 'playlists', label: 'Playlists', icon: 'bi-folder', activeIcon: 'bi-folder-fill', iconSize: 'text-sm' },
  { id: 'profile', label: 'Profile', icon: 'bi-person', activeIcon: 'bi-person-fill', iconSize: 'text-sm' },
  { id: 'settings', label: 'Settings', icon: 'bi-gear-wide', activeIcon: 'bi-gear-wide', iconSize: 'text-sm' },
];

const Sidebar = ({ currentView, setCurrentView, selectedFolderId, onSelectFolder }) => {
  const { user, isAuthenticated, isAuthLoading, isSyncing, signInWithGoogle, signOut } = useAuth();
  const { likedSongs } = useLiked();
  const { folders, createFolder } = usePlaylists();
  const [isCreating, setIsCreating] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  const handleCreatePlaylist = (event) => {
    event.preventDefault();
    const created = createFolder(newPlaylistName);
    if (!created) return;
    setNewPlaylistName('');
    setIsCreating(false);
    if (onSelectFolder) {
      onSelectFolder(created.id);
    } else {
      setCurrentView('playlists');
    }
  };

  return (
    <aside className="sidebar">
      {/* Top Floating Glass Nav Card */}
      <div className="sidebar-glass-card sidebar-content">
        <div className="sidebar-brand mb-4 flex items-center gap-2.5 px-1 text-[19px] font-bold tracking-[-0.3px] text-am-text">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-zinc-900 text-white shadow-sm">
            <i className="bi bi-soundwave text-[16px]" aria-hidden="true" />
          </span>
          <span>Muer</span>
        </div>
        <nav aria-label="Main navigation">
          <ul>
            {NAV_ITEMS.map((item) => {
              const isActive = currentView === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setCurrentView(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`sidebar-nav-btn${isActive ? ' active' : ''}`}
                  >
                    <span
                      className={`sidebar-nav-icon inline-flex ${item.iconSize} ${isActive ? 'text-am-text' : 'text-inherit'}`}
                      aria-hidden="true"
                    >
                      <i className={`bi ${isActive ? item.activeIcon : item.icon}`} />
                    </span>
                    <span className="sidebar-nav-label">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Bottom Floating Glass Your Library + Auth Card */}
      <div className="sidebar-glass-card sidebar-library-card">
        <div className="mb-3 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => setCurrentView('playlists')}
            className="flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-[13px] font-semibold tracking-[0.01em] text-am-text transition-colors hover:opacity-75"
          >
            <i className="bi bi-collection text-[14px] text-am-text-secondary" aria-hidden="true" />
            <span>Your Library</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCreating((prev) => !prev)}
            aria-label={isCreating ? 'Cancel new playlist' : 'New playlist'}
            aria-expanded={isCreating}
            title="New playlist"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-zinc-900/10 bg-zinc-900/[0.04] text-[15px] text-zinc-700 transition-colors hover:bg-zinc-900/[0.1] hover:text-am-text"
          >
            <i className={`bi ${isCreating ? 'bi-x' : 'bi-plus'}`} aria-hidden="true" />
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreatePlaylist} className="mb-3 flex flex-col gap-2 rounded-xl border border-zinc-900/10 bg-zinc-900/[0.04] p-2.5">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Playlist name..."
              aria-label="New playlist name"
              autoFocus
              className="w-full rounded-lg border border-zinc-900/15 bg-white px-2.5 py-1.5 text-[12.5px] text-am-text placeholder-zinc-400 outline-none focus:border-zinc-900"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsCreating(false);
                  setNewPlaylistName('');
                }}
                className="cursor-pointer rounded-md border-0 bg-transparent px-2 py-1 text-[11.5px] font-medium text-am-text-secondary hover:text-am-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newPlaylistName.trim()}
                className="cursor-pointer rounded-md border-0 bg-am-accent px-2.5 py-1 text-[11.5px] font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
              >
                Create
              </button>
            </div>
          </form>
        )}

        <div className="sidebar-scroll flex-1 space-y-1 overflow-y-auto pr-0.5">
          {/* Quick Liked Songs Shortcut */}
          <button
            type="button"
            onClick={() => setCurrentView('liked')}
            aria-current={currentView === 'liked' ? 'page' : undefined}
            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-0 px-2 py-2 text-left transition-colors ${
              currentView === 'liked' ? 'bg-zinc-900/[0.08] text-am-text' : 'bg-transparent text-am-text hover:bg-zinc-900/[0.05]'
            }`}
          >
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-zinc-800 to-zinc-600 text-white shadow-sm">
              <i className="bi bi-heart-fill text-[13px]" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-am-text">Liked Songs</div>
              <div className="truncate text-[11px] text-am-text-secondary">
                {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'}
              </div>
            </div>
          </button>

          {folders.length === 0 ? (
            <button
              type="button"
              onClick={() => setIsCreating(true)}
              className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-zinc-900/15 bg-zinc-900/[0.02] px-2.5 py-2.5 text-left text-[12px] text-am-text-secondary transition-colors hover:border-zinc-900/30 hover:text-am-text"
            >
              <i className="bi bi-plus-circle text-[14px] text-am-text" aria-hidden="true" />
              <span>Create your first playlist</span>
            </button>
          ) : (
            folders.map((folder) => {
              const cover = folder.songs?.[0]?.thumbnailUrl;
              const isSelected = currentView === 'playlists' && selectedFolderId === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => (onSelectFolder ? onSelectFolder(folder.id) : setCurrentView('playlists'))}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-0 px-2 py-2 text-left transition-colors ${
                    isSelected ? 'bg-zinc-900/[0.08] text-am-text' : 'bg-transparent text-am-text hover:bg-zinc-900/[0.05]'
                  }`}
                >
                  {cover ? (
                    <img
                      src={cover}
                      alt={folder.name}
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-zinc-900/[0.06] text-am-text-secondary">
                      <i className="bi bi-music-note-list text-[14px]" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-am-text">{folder.name}</div>
                    <div className="truncate text-[11px] text-am-text-secondary">
                      Playlist · {folder.songs?.length || 0}{' '}
                      {(folder.songs?.length || 0) === 1 ? 'song' : 'songs'}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="sidebar-auth mt-3 border-t border-zinc-900/10 pt-3">
          {isAuthLoading ? (
            <div className="px-2 py-1.5 text-[12px] text-am-text-secondary">Checking session...</div>
          ) : isAuthenticated ? (
            <div className="flex items-center gap-2 rounded-xl bg-zinc-900/[0.04] px-2 py-1.5">
              <button
                type="button"
                onClick={() => setCurrentView('profile')}
                aria-label="Open profile"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-1 py-0.5 text-left transition-colors hover:bg-zinc-900/[0.05]"
              >
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-am-accent text-[13px] font-bold text-white">
                    {(user.name || user.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-semibold text-am-text">
                    {user.name || 'Account'}
                  </div>
                  <div className="truncate text-[11px] text-am-text-secondary">
                    {isSyncing ? 'Syncing library...' : user.email}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                title="Sign out"
                className="flex shrink-0 cursor-pointer items-center rounded-md border-0 bg-transparent p-1.5 text-[15px] text-am-text-secondary transition-colors hover:bg-zinc-900/[0.08] hover:text-am-text"
              >
                <i className="bi bi-box-arrow-right" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-900/12 bg-zinc-900/[0.04] px-3 py-2 text-[12.5px] font-semibold text-am-text transition-colors hover:bg-zinc-900/[0.09]"
            >
              <i className="bi bi-google text-am-text" aria-hidden="true" />
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
