const PLAYLIST_FOLDERS_KEY = 'muer_playlist_folders';

export const readPlaylistFolders = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(PLAYLIST_FOLDERS_KEY) || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

export const savePlaylistFolders = (folders) => {
  try {
    localStorage.setItem(PLAYLIST_FOLDERS_KEY, JSON.stringify(folders));
  } catch (error) {
    console.error('Failed to save playlist folders:', error);
  }
};

export const appendSongToFolder = (folders, folderId, song) => {
  const updated = folders.map((folder) => {
    if (folder.id !== folderId) return folder;
    const songs = Array.isArray(folder.songs) ? folder.songs : [];
    return songs.some((entry) => entry.id === song.id)
      ? folder
      : { ...folder, songs: [...songs, song] };
  });
  savePlaylistFolders(updated);
  return updated;
};
