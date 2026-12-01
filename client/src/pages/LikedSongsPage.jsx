import { useMemo, useState } from 'react';
import { useAuth } from '../playback/AuthContext';
import { useLiked } from '../playback/LikedContext';
import { usePlayback } from '../playback/playBack';
import { useQueue } from '../playback/QueueContext';
import { formatSubscriberCount } from '../search/resultFilter';
import TrackRow from '../components/TrackRow';
import PageBackButton from '../components/PageBackButton';

const shuffleList = (items) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const LikedSongsPage = ({ onOpenChannel, onBack, canGoBack = true } = {}) => {
  const { user } = useAuth();
  const {
    likedSongs,
    toggleLike,
    removeLikedSong,
    likedArtists,
    removeLikedArtist,
  } = useLiked();
  const { addToQueue } = useQueue();
  const { currentTrack, isPlaying, togglePlayPause } = usePlayback();
  const [filterText, setFilterText] = useState('');

  const filteredSongs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return likedSongs;
    return likedSongs.filter(
      (song) =>
        String(song.title || '').toLowerCase().includes(q) ||
        String(song.artist || '').toLowerCase().includes(q)
    );
  }, [likedSongs, filterText]);

  const filteredArtists = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return likedArtists;
    return likedArtists.filter((artist) =>
      String(artist.name || '').toLowerCase().includes(q)
    );
  }, [likedArtists, filterText]);

  return (
    <main className="main-content p-0!">
      {/* Spotify Purple-Emerald Hero Banner */}
      <div className="bg-gradient-to-b from-[#450af5]/55 via-[#182722]/60 to-[#121212] px-5 pt-5 pb-7 sm:px-7">
        <div className="mb-5 flex items-center gap-3">
          <PageBackButton onBack={onBack} disabled={!canGoBack} compact />
          <span className="text-[12px] font-semibold tracking-wider text-[#b3b3b3] uppercase">
            Library / Liked Songs
          </span>
        </div>

        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-end sm:gap-6">
          <div className="grid h-36 w-36 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#450af5] via-[#2d2586] to-[#1db954] shadow-[0_20px_48px_rgba(0,0,0,0.65)] sm:h-48 sm:w-48">
            <i className="bi bi-heart-fill text-[52px] text-white drop-shadow-md sm:text-[72px]" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <span className="inline-block rounded bg-white/10 px-2 py-0.5 text-[11px] font-bold tracking-widest text-white uppercase">
              Playlist
            </span>
            <h1 className="mt-2 mb-2 text-[34px] leading-none font-black tracking-tight text-white sm:text-[52px]">
              Liked Songs
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#b3b3b3]">
              <span className="font-bold text-white">{user?.name || 'You'}</span>
              <span>•</span>
              <span>
                {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'}
              </span>
              {likedArtists.length > 0 && (
                <>
                  <span>•</span>
                  <span>
                    {likedArtists.length} {likedArtists.length === 1 ? 'artist' : 'artists'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-7">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={likedSongs.length === 0}
            onClick={() => addToQueue(likedSongs, 0)}
            aria-label="Play Liked Songs"
            className="grid h-13 w-13 cursor-pointer place-items-center rounded-full border-0 bg-[#1db954] text-black shadow-[0_8px_24px_rgba(29,185,84,0.35)] transition-transform hover:scale-105 hover:bg-[#1ed760] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <i className="bi bi-play-fill ml-0.5 text-[28px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={likedSongs.length === 0}
            onClick={() => addToQueue(shuffleList(likedSongs), 0)}
            aria-label="Shuffle Liked Songs"
            title="Shuffle Liked Songs"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[20px] text-[#b3b3b3] transition-colors hover:bg-white/10 hover:text-[#1db954] disabled:opacity-40"
          >
            <i className="bi bi-shuffle" aria-hidden="true" />
          </button>
        </div>

        {(likedSongs.length > 0 || likedArtists.length > 0) && (
          <div className="relative w-full sm:w-64">
            <i
              className="bi bi-search pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[13px] text-[#b3b3b3]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter liked songs & artists..."
              aria-label="Filter liked songs and artists"
              className="w-full rounded-full border border-white/10 bg-[#181818] py-1.5 pr-4 pl-9 text-[13px] text-white placeholder-[#727272] outline-none focus:border-white/40 focus:bg-[#242424]"
            />
          </div>
        )}
      </div>

      {/* Liked Artists Section */}
      {filteredArtists.length > 0 && (
        <section aria-label="Liked artists" className="px-4 pb-6 sm:px-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="m-0 text-[17px] font-extrabold text-white">Liked Artists</h2>
            <span className="font-mono text-[11.5px] text-[#b3b3b3]">
              {filteredArtists.length} {filteredArtists.length === 1 ? 'artist' : 'artists'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredArtists.map((artist) => (
              <div
                key={artist.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenChannel?.(artist)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenChannel?.(artist);
                  }
                }}
                className="sp-card group relative flex cursor-pointer flex-col items-center p-4 text-center"
              >
                <button
                  type="button"
                  aria-label={`Unlike ${artist.name}`}
                  title="Remove from Liked Artists"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeLikedArtist(artist.id);
                  }}
                  className="absolute top-2.5 right-2.5 grid h-7 w-7 cursor-pointer place-items-center rounded-full border-0 bg-[#242424]/90 text-[#1db954] transition-transform hover:scale-110 hover:bg-[#333333]"
                >
                  <i className="bi bi-heart-fill text-[12px]" aria-hidden="true" />
                </button>
                <div className="mb-3 h-20 w-20 overflow-hidden rounded-full bg-[#242424] shadow-[0_8px_20px_rgba(0,0,0,0.5)]">
                  {artist.thumbnailUrl ? (
                    <img
                      src={artist.thumbnailUrl}
                      alt={artist.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[24px] font-extrabold text-[#1db954]">
                      {(artist.name || 'A').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="w-full truncate text-[13.5px] font-bold text-white group-hover:text-[#1db954]">
                  {artist.name}
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#b3b3b3]">
                  {artist.subscriberCount > 0
                    ? formatSubscriberCount(artist.subscriberCount)
                    : 'Artist'}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tracklist Table */}
      <section aria-label="Liked songs list" className="px-4 pb-8 sm:px-7">
        {likedSongs.length === 0 && likedArtists.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#181818] px-6 py-12 text-center text-[#b3b3b3]">
            <i className="bi bi-heart mb-3 block text-[36px] text-[#1db954]" aria-hidden="true" />
            <p className="m-0 text-[15px] font-semibold text-white">Songs &amp; artists you like will appear here</p>
            <p className="mt-1 mb-0 text-[13px] text-[#b3b3b3]">
              Tap the heart on any song or artist channel to save it to your library.
            </p>
          </div>
        ) : likedSongs.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#181818] px-6 py-8 text-center text-[13.5px] text-[#b3b3b3]">
            No liked songs yet. Tap the heart on any song to save it here.
          </div>
        ) : filteredSongs.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#181818] px-6 py-8 text-center text-[13.5px] text-[#b3b3b3]">
            No liked songs match &ldquo;{filterText}&rdquo;.
          </div>
        ) : (
          <>
            <div className="mb-1 hidden grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/10 px-2.5 pb-2 text-[11.5px] font-semibold tracking-wider text-[#b3b3b3] uppercase sm:grid">
              <span className="text-center">#</span>
              <span>Title</span>
              <span className="pr-16">
                <i className="bi bi-clock" aria-hidden="true" />
              </span>
            </div>

            <div className="flex flex-col gap-0.5">
              {filteredSongs.map((song, index) => {
                const realIndex = likedSongs.findIndex((s) => s.id === song.id);
                return (
                  <TrackRow
                    key={song.id}
                    track={song}
                    index={index}
                    isCurrent={currentTrack?.id === song.id}
                    isPlaying={isPlaying}
                    liked
                    onPlay={() => addToQueue(likedSongs, realIndex >= 0 ? realIndex : index)}
                    onTogglePause={togglePlayPause}
                    onToggleLike={toggleLike}
                    onOpenChannel={onOpenChannel}
                    onRemove={(item) =>
                      removeLikedSong ? removeLikedSong(item.id) : toggleLike(item)
                    }
                    removeLabel="Remove from liked songs"
                  />
                );
              })}
            </div>
          </>
        )}
      </section>
    </main>
  );
};

export default LikedSongsPage;
