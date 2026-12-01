import { useState } from 'react';
import { useAuth } from '../playback/AuthContext';
import { useLiked } from '../playback/LikedContext';
import { usePlaylists } from '../playback/PlaylistsContext';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: 'bi-house-door', activeIcon: 'bi-house-door-fill' },
  { id: 'search', label: 'Search', icon: 'bi-search', activeIcon: 'bi-search' },
  { id: 'liked', label: 'Liked', icon: 'bi-heart', activeIcon: 'bi-heart-fill' },
  { id: 'playlists', label: 'Playlists', icon: 'bi-music-note-list', activeIcon: 'bi-music-note-list' },
  { id: 'profile', label: 'Profile', icon: 'bi-person', activeIcon: 'bi-person-fill' },
  { id: 'settings', label: 'Settings', icon: 'bi-gear', activeIcon: 'bi-gear-fill' },
];

const Sidebar = ({
  currentView,
  setCurrentView,
  selectedFolderId,
  onSelectFolder,
  onOpenChannel,
}) => {
  const { user, isAuthenticated, isAuthLoading, isSyncing, openLoginDialog, signOut } = useAuth();
  const { likedSongs, likedArtists } = useLiked();
  const { folders, createFolder } = usePlaylists();
  const [isCreating, setIsCreating] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [libraryFilter, setLibraryFilter] = useState('all');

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

  const showLikedShortcut = libraryFilter === 'all' || libraryFilter === 'liked';
  const showArtists = libraryFilter === 'all' || libraryFilter === 'artists';
  const showFolders = libraryFilter === 'all' || libraryFilter === 'playlists';

  return (
    <aside className="sidebar">
      {/* Top Spotify Nav Card */}
      <div className="sidebar-nav-card">
        <div className="sidebar-brand mb-3 flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => setCurrentView('home')}
            className="flex cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-[19px] font-extrabold tracking-tight text-white"
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#1db954] text-black shadow-[0_4px_14px_rgba(29,185,84,0.35)]">
              <i className="bi bi-soundwave text-[16px]" aria-hidden="true" />
            </span>
            <span>Muer</span>
          </button>
          {isAuthenticated && (
            <span className="h-2 w-2 rounded-full bg-[#1db954]" title="Connected" aria-hidden="true" />
          )}
        </div>

        <nav aria-label="Main navigation">
          <ul className="m-0 list-none space-y-0.5 p-0">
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
                    <span className="sidebar-nav-icon inline-flex text-[17px]" aria-hidden="true">
                      <i className={`bi ${isActive ? item.activeIcon : item.icon}`} />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Bottom Your Library + Auth Card */}
      <div className="sidebar-library-card">
        <div className="mb-2.5 flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => setCurrentView('playlists')}
            className="flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-[13.5px] font-bold text-[#b3b3b3] transition-colors hover:text-white"
          >
            <i className="bi bi-collection-play text-[15px]" aria-hidden="true" />
            <span>Your Library</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCreating((prev) => !prev)}
            aria-label={isCreating ? 'Cancel new playlist' : 'New playlist'}
            aria-expanded={isCreating}
            title="Create playlist"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[18px] text-[#b3b3b3] transition-colors hover:bg-white/10 hover:text-white"
          >
            <i className={`bi ${isCreating ? 'bi-x' : 'bi-plus'}`} aria-hidden="true" />
          </button>
        </div>

        <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto px-1.5 no-scrollbar">
          {[
            { id: 'all', label: 'All' },
            { id: 'playlists', label: 'Playlists' },
            { id: 'artists', label: 'Artists' },
            { id: 'liked', label: 'Liked' },
          ].map((pill) => {
            const active = libraryFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setLibraryFilter(pill.id)}
                className={`cursor-pointer rounded-full border-0 px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                  active
                    ? 'bg-white text-black'
                    : 'bg-[#242424] text-[#e5e2e1] hover:bg-[#2f2f2f]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {isCreating && (
          <form
            onSubmit={handleCreatePlaylist}
            className="mx-1 mb-2.5 flex flex-col gap-2 rounded-xl border border-white/10 bg-[#181818] p-2.5"
          >
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Playlist name..."
              aria-label="New playlist name"
              autoFocus
              className="w-full rounded-lg border border-white/10 bg-[#242424] px-2.5 py-1.5 text-[12.5px] text-white placeholder-[#727272] outline-none focus:border-[#1db954]"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsCreating(false);
                  setNewPlaylistName('');
                }}
                className="cursor-pointer rounded-full border-0 bg-transparent px-2.5 py-1 text-[11.5px] font-semibold text-[#b3b3b3] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newPlaylistName.trim()}
                className="cursor-pointer rounded-full border-0 bg-[#1db954] px-3 py-1 text-[11.5px] font-bold text-black transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Create
              </button>
            </div>
          </form>
        )}

        <div className="sidebar-scroll flex-1 space-y-1 overflow-y-auto px-0.5">
          {showLikedShortcut && (
            <button
              type="button"
              onClick={() => setCurrentView('liked')}
              aria-current={currentView === 'liked' ? 'page' : undefined}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 px-2 py-2 text-left transition-colors ${
                currentView === 'liked' ? 'bg-[#282828]' : 'bg-transparent hover:bg-[#1f1f1f]'
              }`}
            >
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-gradient-to-br from-[#450af5] via-[#2d2586] to-[#1db954] text-white shadow-sm">
                <i className="bi bi-heart-fill text-[14px]" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className={`truncate text-[13.5px] font-semibold ${currentView === 'liked' ? 'text-[#1db954]' : 'text-white'}`}>
                  Liked Songs
                </div>
                <div className="truncate text-[11.5px] text-[#b3b3b3]">
                  Playlist · {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'}
                </div>
              </div>
            </button>
          )}

          {showFolders &&
            (folders.length === 0 ? (
              <button
                type="button"
                onClick={() => setIsCreating(true)}
                className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-lg border border-dashed border-white/15 bg-white/[0.02] px-2.5 py-2.5 text-left text-[12px] text-[#b3b3b3] transition-colors hover:border-[#1db954]/50 hover:text-white"
              >
                <i className="bi bi-plus-circle text-[15px] text-[#1db954]" aria-hidden="true" />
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
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 px-2 py-2 text-left transition-colors ${
                      isSelected ? 'bg-[#282828]' : 'bg-transparent hover:bg-[#1f1f1f]'
                    }`}
                  >
                    {cover ? (
                      <img
                        src={cover}
                        alt={folder.name}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-[#242424] text-[#b3b3b3]">
                        <i className="bi bi-music-note-list text-[15px]" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-[13.5px] font-semibold ${isSelected ? 'text-[#1db954]' : 'text-white'}`}>
                        {folder.name}
                      </div>
                      <div className="truncate text-[11.5px] text-[#b3b3b3]">
                        Playlist · {folder.songs?.length || 0}{' '}
                        {(folder.songs?.length || 0) === 1 ? 'song' : 'songs'}
                      </div>
                    </div>
                  </button>
                );
              })
            ))}

          {showArtists &&
            (likedArtists.length > 0 ? (
              likedArtists.map((artist) => (
                <button
                  key={`sidebar-artist-${artist.id}`}
                  type="button"
                  onClick={() => onOpenChannel?.(artist)}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 bg-transparent px-2 py-2 text-left transition-colors hover:bg-[#1f1f1f]"
                >
                  {artist.thumbnailUrl ? (
                    <img
                      src={artist.thumbnailUrl}
                      alt={artist.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#242424] text-[14px] font-bold text-[#1db954]">
                      {(artist.name || 'A').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-semibold text-white">
                      {artist.name}
                    </div>
                    <div className="truncate text-[11.5px] text-[#b3b3b3]">
                      Artist
                    </div>
                  </div>
                </button>
              ))
            ) : libraryFilter === 'artists' ? (
              <div className="mt-1 rounded-lg border border-dashed border-white/15 bg-white/[0.02] px-3 py-3 text-[12px] text-[#b3b3b3]">
                Like artists from Search or an artist channel to save them here.
              </div>
            ) : null)}
        </div>

        <div className="mt-2.5 border-t border-white/10 pt-2.5">
          {isAuthLoading ? (
            <div className="px-2 py-1.5 text-[12px] text-[#b3b3b3]">Checking session...</div>
          ) : isAuthenticated ? (
            <div className="flex items-center gap-2 rounded-lg bg-[#181818] px-2 py-1.5">
              <button
                type="button"
                onClick={() => setCurrentView('profile')}
                aria-label="Open profile"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md border-0 bg-transparent p-0.5 text-left transition-colors hover:bg-white/[0.06]"
              >
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-[#1db954]/50"
                  />
                ) : (
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#1db954] text-[13px] font-bold text-black">
                    {(user.name || user.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-semibold text-white">
                    {user.name || 'Account'}
                  </div>
                  <div className="truncate text-[11px] text-[#b3b3b3]">
                    {isSyncing ? 'Syncing library...' : user.email}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                title="Sign out"
                className="flex shrink-0 cursor-pointer items-center rounded-md border-0 bg-transparent p-1.5 text-[15px] text-[#b3b3b3] transition-colors hover:bg-white/10 hover:text-white"
              >
                <i className="bi bi-box-arrow-right" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={openLoginDialog}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-[#181818] px-3 py-2 text-[12.5px] font-bold text-white transition-all hover:border-white/30 hover:bg-[#282828]"
            >
              <i className="bi bi-box-arrow-in-right text-[#1db954]" aria-hidden="true" />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
