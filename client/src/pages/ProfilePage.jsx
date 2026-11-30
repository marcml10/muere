import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../playback/AuthContext';
import { useLiked } from '../playback/LikedContext';
import { usePlaylists } from '../playback/PlaylistsContext';
import { useRecentlyPlayed } from '../recommendations/recommendations';
import PageBackButton from '../components/PageBackButton';

const STORAGE_PREFIX = 'muer_user_profile';

const DEFAULT_PROFILE = {
  displayName: '',
  handle: '',
  location: '',
  bio: '',
  currentVibe: '',
  favoriteGenres: [],
  favoriteArtists: [],
  favoriteSong: '',
  favoriteAlbum: '',
  favoriteDecade: '',
  preferredLanguages: [],
  listeningTime: '',
  listeningMood: [],
  listeningDevice: '',
  discoveryStyle: '',
  soundPreference: '',
  dreamConcert: '',
  guiltyPleasure: '',
  firstMemory: '',
};

const GENRE_OPTIONS = [
  'Pop',
  'Hip-Hop',
  'Rock',
  'R&B',
  'Electronic',
  'Jazz',
  'Indie',
  'Alternative',
  'Metal',
  'Classical',
  'Lo-Fi',
  'Soul',
  'Acoustic',
  'K-Pop',
  'Latin',
  'Country',
  'Chill',
  'Dance',
  'Blues',
  'Ambient',
  'Reggae',
  'Soundtracks',
];

const SUGGESTED_ARTISTS = [
  'The Weeknd',
  'Daft Punk',
  'Kendrick Lamar',
  'Frank Ocean',
  'Radiohead',
  'Billie Eilish',
  'Taylor Swift',
  'Fred again..',
];

const DECADE_OPTIONS = ['1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s', 'All Eras'];

const LANGUAGE_OPTIONS = [
  'English',
  'Spanish',
  'Japanese',
  'Korean',
  'French',
  'Hindi',
  'Portuguese',
  'Arabic',
  'Instrumental',
  'Other',
];

const VIBE_OPTIONS = [
  'Late-night listening',
  'Deep focus',
  'Gym grind',
  'Road trip',
  'Discovering new music',
  'Nostalgia mode',
];

const LISTENING_TIME_OPTIONS = [
  'Early Morning',
  'Afternoon',
  'Evening Wind-down',
  'Late Night',
  'All Day',
];

const MOOD_OPTIONS = [
  'Energize',
  'Feel good',
  'Relax',
  'Workout',
  'Sad',
  'Party',
  'Focus',
  'Romance',
  'Sleep',
];

const DEVICE_OPTIONS = [
  'Headphones',
  'Earbuds',
  'Studio Monitors',
  'Speakers',
  'Car Audio',
  'Phone',
];

const DISCOVERY_OPTIONS = [
  'New Releases',
  'Deep Album Cuts',
  'Trending Charts',
  'Curated Playlists',
  'Throwback Classics',
];

const SOUND_FOCUS_OPTIONS = [
  'Lyrics & Storytelling',
  'Production & Beats',
  'Vocals & Melody',
  'Live Instrumentation',
  'Balanced Mix',
];

const QUESTION_KEYS = [
  'displayName',
  'handle',
  'location',
  'currentVibe',
  'bio',
  'favoriteGenres',
  'favoriteArtists',
  'favoriteSong',
  'favoriteAlbum',
  'favoriteDecade',
  'preferredLanguages',
  'listeningTime',
  'listeningMood',
  'listeningDevice',
  'discoveryStyle',
  'soundPreference',
  'dreamConcert',
  'guiltyPleasure',
  'firstMemory',
];

const getStorageKey = (userId) => `${STORAGE_PREFIX}_${userId || 'guest'}`;

const normalizeProfile = (raw = {}, fallbackName = '') => {
  const cleanTags = (list) => {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const trimmed = String(item || '').trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        out.push(trimmed);
      }
    }
    return out;
  };

  return {
    displayName: String(raw.displayName ?? fallbackName ?? ''),
    handle: String(raw.handle ?? '').replace(/^@+/, ''),
    location: String(raw.location ?? ''),
    bio: String(raw.bio ?? ''),
    currentVibe: String(raw.currentVibe ?? ''),
    favoriteGenres: cleanTags(raw.favoriteGenres),
    favoriteArtists: cleanTags(raw.favoriteArtists),
    favoriteSong: String(raw.favoriteSong ?? ''),
    favoriteAlbum: String(raw.favoriteAlbum ?? ''),
    favoriteDecade: String(raw.favoriteDecade ?? ''),
    preferredLanguages: cleanTags(raw.preferredLanguages),
    listeningTime: String(raw.listeningTime ?? ''),
    listeningMood: cleanTags(raw.listeningMood),
    listeningDevice: String(raw.listeningDevice ?? ''),
    discoveryStyle: String(raw.discoveryStyle ?? ''),
    soundPreference: String(raw.soundPreference ?? ''),
    dreamConcert: String(raw.dreamConcert ?? ''),
    guiltyPleasure: String(raw.guiltyPleasure ?? ''),
    firstMemory: String(raw.firstMemory ?? ''),
  };
};

const readStoredProfile = (storageKey, fallbackName = '') => {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (!raw || typeof raw !== 'object') return null;
    return normalizeProfile(raw, fallbackName);
  } catch {
    return null;
  }
};

const countAnswered = (profile) =>
  QUESTION_KEYS.reduce((total, key) => {
    const value = profile[key];
    if (Array.isArray(value)) return total + (value.length > 0 ? 1 : 0);
    return total + (String(value || '').trim().length > 0 ? 1 : 0);
  }, 0);

const INPUT_CLASS =
  'w-full rounded-xl border border-am-border bg-zinc-900/[0.03] px-3.5 py-2.5 text-[13.5px] text-am-text placeholder-am-text-secondary/70 transition-colors outline-none focus:border-am-accent focus:bg-am-surface';

const SectionCard = ({ icon, title, subtitle, children }) => (
  <section className="flex flex-col gap-6 rounded-2xl border border-am-border bg-am-surface p-5 shadow-xs sm:p-6">
    <div className="flex items-start gap-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-zinc-900/[0.06] text-am-text">
        <i className={`bi ${icon} text-[16px]`} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 className="m-0 text-[17px] font-semibold text-am-text">{title}</h2>
        {subtitle && <p className="mt-0.5 mb-0 text-[12.5px] text-am-text-secondary">{subtitle}</p>}
      </div>
    </div>
    <div className="flex flex-col gap-6">{children}</div>
  </section>
);

const TextQuestion = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  maxLength = 160,
  prefix,
  action,
}) => (
  <div className="flex flex-col gap-2">
    <label htmlFor={id} className="block text-[13px] leading-snug font-medium text-am-text">
      {label}
    </label>
    <div className="relative flex items-center gap-2">
      <div className="relative flex-1">
        {prefix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[13.5px] font-medium text-am-text-secondary"
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="text"
          value={value}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${INPUT_CLASS} ${prefix ? 'pl-8' : ''}`}
        />
      </div>
      {action}
    </div>
  </div>
);

const ChipSelector = ({
  label,
  hint,
  options,
  value,
  onChange,
  multi = false,
  allowCustom = false,
  customPlaceholder = 'Add custom...',
  maxItems = 25,
}) => {
  const labelId = useId();
  const [customValue, setCustomValue] = useState('');
  const selectedList = useMemo(
    () => (multi ? (Array.isArray(value) ? value : []) : value ? [value] : []),
    [multi, value]
  );

  const mergedOptions = useMemo(() => {
    const known = new Set(options.map((o) => o.toLowerCase()));
    const extras = selectedList.filter((item) => !known.has(item.toLowerCase()));
    return [...options, ...extras];
  }, [options, selectedList]);

  const toggleOption = (option) => {
    if (!multi) {
      onChange(value === option ? '' : option);
      return;
    }
    const exists = selectedList.some((item) => item.toLowerCase() === option.toLowerCase());
    if (exists) {
      onChange(selectedList.filter((item) => item.toLowerCase() !== option.toLowerCase()));
    } else if (selectedList.length < maxItems) {
      onChange([...selectedList, option]);
    }
  };

  const addCustom = () => {
    const trimmed = customValue.trim();
    if (!trimmed) return;
    if (!multi) {
      onChange(trimmed);
      setCustomValue('');
      return;
    }
    const exists = selectedList.some((item) => item.toLowerCase() === trimmed.toLowerCase());
    if (!exists && selectedList.length < maxItems) {
      onChange([...selectedList, trimmed]);
    }
    setCustomValue('');
  };

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span id={labelId} className="text-[13px] leading-snug font-medium text-am-text">
          {label}
        </span>
        {hint && <span className="text-[11.5px] text-am-text-secondary">{hint}</span>}
      </div>

      <div className="flex flex-wrap gap-2">
        {mergedOptions.map((option) => {
          const active = selectedList.some((item) => item.toLowerCase() === option.toLowerCase());
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => toggleOption(option)}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                active
                  ? 'border-am-accent bg-am-accent text-white shadow-xs'
                  : 'border-am-border bg-zinc-900/[0.03] text-am-text-secondary hover:border-zinc-900/25 hover:bg-zinc-900/[0.07] hover:text-am-text'
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>

      {allowCustom && (
        <div className="flex max-w-[340px] items-center gap-2 pt-0.5">
          <input
            type="text"
            value={customValue}
            maxLength={50}
            onChange={(e) => setCustomValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder={customPlaceholder}
            aria-label={`Add custom ${label.toLowerCase()}`}
            className="min-w-0 flex-1 rounded-xl border border-am-border bg-zinc-900/[0.03] px-3 py-1.5 text-[12.5px] text-am-text placeholder-am-text-secondary/70 outline-none focus:border-am-accent focus:bg-am-surface"
          />
          <button
            type="button"
            disabled={!customValue.trim()}
            onClick={addCustom}
            className="cursor-pointer rounded-xl border border-am-border bg-zinc-900/[0.05] px-3 py-1.5 text-[12px] font-semibold text-am-text transition-colors hover:bg-zinc-900/[0.1] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Add
          </button>
        </div>
      )}
    </div>
  );
};

const TagListInput = ({
  id,
  label,
  hint,
  tags,
  onChange,
  placeholder,
  suggestions = [],
  onQuickSearch,
  maxItems = 30,
}) => {
  const [draft, setDraft] = useState('');

  const addTag = (rawValue = draft) => {
    const trimmed = String(rawValue || '').trim();
    if (!trimmed) return;
    const exists = tags.some((t) => t.toLowerCase() === trimmed.toLowerCase());
    if (!exists && tags.length < maxItems) {
      onChange([...tags, trimmed]);
    }
    if (rawValue === draft) {
      setDraft('');
    }
  };

  const removeTag = (target) => {
    onChange(tags.filter((t) => t.toLowerCase() !== target.toLowerCase()));
  };

  const remainingSuggestions = suggestions.filter(
    (s) => !tags.some((t) => t.toLowerCase() === s.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] leading-snug font-medium text-am-text">
          {label}
        </label>
        {hint && <span className="text-[11.5px] text-am-text-secondary">{hint}</span>}
      </div>

      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          maxLength={80}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder={placeholder}
          className={`${INPUT_CLASS} flex-1`}
        />
        <button
          type="button"
          disabled={!draft.trim() || tags.length >= maxItems}
          onClick={() => addTag()}
          className="cursor-pointer rounded-xl border border-am-border bg-zinc-900/[0.06] px-4 py-2.5 text-[13px] font-semibold text-am-text transition-colors hover:bg-zinc-900/[0.12] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Add
        </button>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1.5 rounded-full bg-am-accent py-1 pr-1.5 pl-3 text-[12.5px] font-medium text-white"
            >
              {onQuickSearch ? (
                <button
                  type="button"
                  onClick={() => onQuickSearch(tag)}
                  title={`Search ${tag}`}
                  className="cursor-pointer border-0 bg-transparent p-0 text-inherit hover:underline"
                >
                  {tag}
                </button>
              ) : (
                <span>{tag}</span>
              )}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Remove ${tag}`}
                className="grid h-5 w-5 cursor-pointer place-items-center rounded-full border-0 bg-white/20 text-white transition-colors hover:bg-white/35"
              >
                <i className="bi bi-x text-[13px]" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {remainingSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11.5px] text-am-text-secondary">Quick add:</span>
          {remainingSuggestions.slice(0, 6).map((artist) => (
            <button
              key={artist}
              type="button"
              onClick={() => addTag(artist)}
              className="cursor-pointer rounded-full border border-am-border bg-zinc-900/[0.03] px-2.5 py-0.5 text-[11.5px] text-am-text-secondary transition-colors hover:border-zinc-900/25 hover:text-am-text"
            >
              + {artist}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const ProfilePage = ({ onTriggerSearch, onNavigate, onBack, canGoBack = true } = {}) => {
  const { user, isAuthenticated, signInWithGoogle } = useAuth();
  const storageKey = getStorageKey(user?.id);

  return (
    <ProfileContent
      key={storageKey}
      storageKey={storageKey}
      user={user}
      isAuthenticated={isAuthenticated}
      signInWithGoogle={signInWithGoogle}
      onTriggerSearch={onTriggerSearch}
      onNavigate={onNavigate}
      onBack={onBack}
      canGoBack={canGoBack}
    />
  );
};

const ProfileContent = ({
  storageKey,
  user,
  isAuthenticated,
  signInWithGoogle,
  onTriggerSearch,
  onNavigate,
  onBack,
  canGoBack,
}) => {
  const { likedSongs } = useLiked();
  const { folders } = usePlaylists();
  const recentlyPlayed = useRecentlyPlayed(15);

  const [initialState] = useState(() => {
    const stored = readStoredProfile(storageKey, user?.name || '');
    const guestFallback =
      !stored && user?.id ? readStoredProfile(getStorageKey(null), user?.name || '') : null;
    return {
      profile: stored || guestFallback || normalizeProfile(DEFAULT_PROFILE, user?.name || ''),
      hasGuestFallback: Boolean(guestFallback),
    };
  });

  const [profile, setProfile] = useState(initialState.profile);
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [isDirty, setIsDirty] = useState(initialState.hasGuestFallback);
  const [lastSavedAt, setLastSavedAt] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let active = true;
    const loadProfile = async () => {
      setIsLoadingRemote(true);
      try {
        const data = await apiFetch('/api/profile');
        if (!active) return;
        if (data?.hasSavedProfile && data.profile) {
          const normalized = normalizeProfile(data.profile, user?.name || '');
          setProfile(normalized);
          setLastSavedAt(data.profile.updatedAt || null);
          setIsDirty(false);
          try {
            localStorage.setItem(storageKey, JSON.stringify(normalized));
          } catch {
            // Ignore localStorage quota issues
          }
        }
      } catch (err) {
        if (!active) return;
        console.warn('[ProfilePage] Failed to load remote profile:', err.message);
      } finally {
        if (active) setIsLoadingRemote(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, [isAuthenticated, storageKey, user?.name]);

  const updateField = useCallback(
    (field, value) => {
      setSaveError(null);
      setSaveMessage(null);
      setIsDirty(true);
      setProfile((prev) => {
        const next = { ...prev, [field]: value };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore localStorage write errors
        }
        return next;
      });
    },
    [storageKey]
  );

  const handleSave = async (event) => {
    event?.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    const normalized = normalizeProfile(profile, user?.name || '');
    setProfile(normalized);
    try {
      localStorage.setItem(storageKey, JSON.stringify(normalized));
    } catch {
      // Ignore localStorage errors
    }

    if (!isAuthenticated) {
      setIsSaving(false);
      setIsDirty(false);
      setLastSavedAt(new Date().toISOString());
      setSaveMessage('Saved on this device. Sign in with Google to sync across devices.');
      return;
    }

    try {
      const response = await apiFetch('/api/profile', {
        method: 'PATCH',
        body: normalized,
      });
      if (response?.profile) {
        const synced = normalizeProfile(response.profile, user?.name || '');
        setProfile(synced);
        setLastSavedAt(response.profile.updatedAt || new Date().toISOString());
        try {
          localStorage.setItem(storageKey, JSON.stringify(synced));
        } catch {
          // Ignore localStorage errors
        }
      } else {
        setLastSavedAt(new Date().toISOString());
      }
      setIsDirty(false);
      setSaveMessage('Profile saved to your account.');
    } catch (err) {
      setSaveError(err.message || 'Could not save profile to server; changes kept locally.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    const empty = normalizeProfile(DEFAULT_PROFILE, user?.name || '');
    setProfile(empty);
    setIsDirty(true);
    setSaveError(null);
    setSaveMessage('Cleared form. Click Save Profile to update.');
    try {
      localStorage.setItem(storageKey, JSON.stringify(empty));
    } catch {
      // Ignore localStorage errors
    }
  };

  const answeredCount = useMemo(() => countAnswered(profile), [profile]);
  const totalQuestions = QUESTION_KEYS.length;
  const completionPct = Math.round((answeredCount / totalQuestions) * 100);

  const displayTitle = profile.displayName.trim() || user?.name || 'Music Listener';
  const avatarInitial = displayTitle.slice(0, 1).toUpperCase();

  return (
    <main className="main-content">
      <div className="mx-auto flex max-w-[920px] flex-col gap-6 pb-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <PageBackButton onBack={onBack} disabled={!canGoBack} className="mt-1" />
            <div>
              <h1 className="m-0 text-[32px] font-bold tracking-[-0.5px] text-am-text">Profile</h1>
              <p className="mt-1 mb-0 text-[13.5px] text-am-text-secondary">
                Tell Muer about your musical identity, favorite artists, genres, and listening habits.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-am-border bg-am-surface px-4 py-2 text-[12.5px] font-semibold text-am-text transition-colors hover:bg-am-hover"
              >
                <i className="bi bi-google text-am-text" aria-hidden="true" />
                <span>Sign in to sync</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-am-accent px-5 py-2 text-[13px] font-semibold text-white shadow-xs transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <i
                className={`bi ${isSaving ? 'bi-arrow-repeat animate-spin' : 'bi-check2-circle'}`}
                aria-hidden="true"
              />
              <span>{isSaving ? 'Saving...' : isDirty ? 'Save Profile*' : 'Save Profile'}</span>
            </button>
          </div>
        </header>

        {/* Live Profile Card */}
        <section
          aria-label="Profile overview"
          className="relative overflow-hidden rounded-2xl border border-am-border bg-gradient-to-br from-zinc-900/[0.05] via-am-surface to-am-surface p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex min-w-0 items-center gap-4">
              {user?.image ? (
                <img
                  src={user.image}
                  alt={displayTitle}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 shrink-0 rounded-full border border-am-border object-cover shadow-xs"
                />
              ) : (
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-am-accent text-[24px] font-bold text-white shadow-xs">
                  {avatarInitial}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="m-0 truncate text-[22px] font-bold text-am-text">{displayTitle}</h2>
                  {profile.handle && (
                    <span className="rounded-full border border-am-border bg-zinc-900/[0.04] px-2.5 py-0.5 text-[12px] font-medium text-am-text-secondary">
                      @{profile.handle}
                    </span>
                  )}
                  {profile.currentVibe && (
                    <span className="rounded-full bg-am-accent px-2.5 py-0.5 text-[11.5px] font-semibold text-white">
                      {profile.currentVibe}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-am-text-secondary">
                  {profile.location && (
                    <span className="inline-flex items-center gap-1">
                      <i className="bi bi-geo-alt text-am-text" aria-hidden="true" />
                      {profile.location}
                    </span>
                  )}
                  {profile.favoriteDecade && (
                    <span className="inline-flex items-center gap-1">
                      <i className="bi bi-vinyl text-am-text" aria-hidden="true" />
                      {profile.favoriteDecade}
                    </span>
                  )}
                  {profile.listeningTime && (
                    <span className="inline-flex items-center gap-1">
                      <i className="bi bi-clock text-am-text" aria-hidden="true" />
                      {profile.listeningTime}
                    </span>
                  )}
                </div>

                {profile.bio && (
                  <p className="mt-2 mb-0 max-w-[60ch] text-[13px] leading-relaxed text-am-text/85">
                    {profile.bio}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate?.('liked')}
                className="cursor-pointer rounded-xl border border-am-border bg-am-surface px-3.5 py-2 text-center transition-colors hover:bg-am-hover"
              >
                <div className="text-[17px] font-bold text-am-text tabular-nums">{likedSongs.length}</div>
                <div className="text-[11px] text-am-text-secondary">Liked</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.('playlists')}
                className="cursor-pointer rounded-xl border border-am-border bg-am-surface px-3.5 py-2 text-center transition-colors hover:bg-am-hover"
              >
                <div className="text-[17px] font-bold text-am-text tabular-nums">{folders.length}</div>
                <div className="text-[11px] text-am-text-secondary">Playlists</div>
              </button>
              <div className="rounded-xl border border-am-border bg-am-surface px-3.5 py-2 text-center">
                <div className="text-[17px] font-bold text-am-text tabular-nums">{recentlyPlayed.length}</div>
                <div className="text-[11px] text-am-text-secondary">Recent</div>
              </div>
            </div>
          </div>

          {/* Completion Progress + Quick Links */}
          <div className="mt-5 border-t border-am-border pt-4">
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="font-medium text-am-text-secondary">
                Profile Questionnaire · {answeredCount} of {totalQuestions} answered
              </span>
              <span className="font-semibold text-am-text tabular-nums">{completionPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900/10">
              <div
                className="h-full rounded-full bg-am-accent transition-[width] duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>

            {(profile.favoriteGenres.length > 0 || profile.favoriteArtists.length > 0) && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11.5px] text-am-text-secondary">Jump to listen:</span>
                {profile.favoriteArtists.slice(0, 4).map((artist) => (
                  <button
                    key={`hero-artist-${artist}`}
                    type="button"
                    onClick={() => onTriggerSearch?.(artist)}
                    className="cursor-pointer rounded-full border border-am-border bg-am-surface px-2.5 py-0.5 text-[11.5px] font-medium text-am-text transition-colors hover:border-am-accent hover:bg-am-accent hover:text-white"
                  >
                    <i className="bi bi-person-badge mr-1 text-[10px]" aria-hidden="true" />
                    {artist}
                  </button>
                ))}
                {profile.favoriteGenres.slice(0, 4).map((genre) => (
                  <button
                    key={`hero-genre-${genre}`}
                    type="button"
                    onClick={() => onTriggerSearch?.(`${genre} music`)}
                    className="cursor-pointer rounded-full border border-am-border bg-zinc-900/[0.04] px-2.5 py-0.5 text-[11.5px] font-medium text-am-text-secondary transition-colors hover:bg-am-hover hover:text-am-text"
                  >
                    #{genre}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {(isLoadingRemote || saveMessage || saveError) && (
          <div className="space-y-2">
            {isLoadingRemote && (
              <div className="rounded-xl border border-am-border bg-am-surface px-4 py-2.5 text-[13px] text-am-text-secondary">
                Loading your saved profile...
              </div>
            )}
            {saveMessage && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-600/25 bg-emerald-500/10 px-4 py-2.5 text-[13px] font-medium text-emerald-800"
              >
                <i className="bi bi-check-circle-fill" aria-hidden="true" />
                <span>{saveMessage}</span>
              </div>
            )}
            {saveError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-600/25 bg-red-500/10 px-4 py-2.5 text-[13px] font-medium text-red-800"
              >
                <i className="bi bi-exclamation-triangle-fill" aria-hidden="true" />
                <span>{saveError}</span>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSave} className="flex flex-col gap-6">
          {/* Section 1: Identity */}
          <SectionCard
            icon="bi-person-lines-fill"
            title="Identity & Basics"
            subtitle="Who are you when you hit play?"
          >
            <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
              <TextQuestion
                id="profile-display-name"
                label="What's your name or nickname?"
                value={profile.displayName}
                onChange={(val) => updateField('displayName', val)}
                placeholder="e.g. Alex Rivera"
                maxLength={80}
              />
              <TextQuestion
                id="profile-handle"
                label="Choose a listener handle"
                value={profile.handle}
                onChange={(val) => updateField('handle', val.replace(/^@+/, ''))}
                placeholder="nightowl_beats"
                maxLength={40}
                prefix="@"
              />
            </div>

            <TextQuestion
              id="profile-location"
              label="Where are you listening from?"
              value={profile.location}
              onChange={(val) => updateField('location', val)}
              placeholder="e.g. Tokyo, London, Lagos..."
              maxLength={100}
            />

            <ChipSelector
              label="What's your current listening vibe?"
              hint="Pick one or type your own"
              options={VIBE_OPTIONS}
              value={profile.currentVibe}
              onChange={(val) => updateField('currentVibe', val)}
              allowCustom
              customPlaceholder="Custom vibe..."
            />

            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="profile-bio" className="text-[13px] leading-snug font-medium text-am-text">
                  Short music bio — how would you describe your taste?
                </label>
                <span className="text-[11px] text-am-text-secondary tabular-nums">
                  {profile.bio.length}/500
                </span>
              </div>
              <textarea
                id="profile-bio"
                rows={3}
                maxLength={500}
                value={profile.bio}
                onChange={(e) => updateField('bio', e.target.value)}
                placeholder="e.g. Always chasing warm synths, late-night R&B, and live drum solos..."
                className={`${INPUT_CLASS} resize-y`}
              />
            </div>
          </SectionCard>

          {/* Section 2: Music Taste */}
          <SectionCard
            icon="bi-music-note-beamed"
            title="Music Taste & Favorites"
            subtitle="The artists, genres, songs, and eras that define your library."
          >
            <ChipSelector
              label="What are your favorite genres?"
              hint={`${profile.favoriteGenres.length} selected`}
              options={GENRE_OPTIONS}
              value={profile.favoriteGenres}
              onChange={(val) => updateField('favoriteGenres', val)}
              multi
              allowCustom
              customPlaceholder="Add another genre (e.g. Afrobeats)..."
              maxItems={25}
            />

            <TagListInput
              id="profile-favorite-artists"
              label="Who are your favorite artists or bands?"
              hint="Press Enter or click Add · Click a saved artist to search"
              tags={profile.favoriteArtists}
              onChange={(val) => updateField('favoriteArtists', val)}
              placeholder="Type an artist name (e.g. Frank Ocean)"
              suggestions={SUGGESTED_ARTISTS}
              onQuickSearch={(artist) => onTriggerSearch?.(artist)}
            />

            <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
              <TextQuestion
                id="profile-favorite-song"
                label="What's your all-time favorite song?"
                value={profile.favoriteSong}
                onChange={(val) => updateField('favoriteSong', val)}
                placeholder="e.g. Nights — Frank Ocean"
                maxLength={160}
                action={
                  profile.favoriteSong.trim() && onTriggerSearch ? (
                    <button
                      type="button"
                      onClick={() => onTriggerSearch(profile.favoriteSong.trim())}
                      aria-label="Search favorite song"
                      title="Search this song"
                      className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-am-border bg-zinc-900/[0.04] text-am-text transition-colors hover:border-am-accent hover:bg-am-accent hover:text-white"
                    >
                      <i className="bi bi-search text-[14px]" aria-hidden="true" />
                    </button>
                  ) : null
                }
              />

              <TextQuestion
                id="profile-favorite-album"
                label="Favorite album from start to finish?"
                value={profile.favoriteAlbum}
                onChange={(val) => updateField('favoriteAlbum', val)}
                placeholder="e.g. Random Access Memories"
                maxLength={160}
              />
            </div>

            <ChipSelector
              label="Favorite musical decade or era"
              options={DECADE_OPTIONS}
              value={profile.favoriteDecade}
              onChange={(val) => updateField('favoriteDecade', val)}
            />

            <ChipSelector
              label="Which languages do you love listening to?"
              hint="Select all that apply"
              options={LANGUAGE_OPTIONS}
              value={profile.preferredLanguages}
              onChange={(val) => updateField('preferredLanguages', val)}
              multi
              allowCustom
              customPlaceholder="Add a language..."
            />
          </SectionCard>

          {/* Section 3: Listening Habits */}
          <SectionCard
            icon="bi-headphones"
            title="Listening Habits"
            subtitle="When, how, and why you press play."
          >
            <ChipSelector
              label="When do you listen to music the most?"
              options={LISTENING_TIME_OPTIONS}
              value={profile.listeningTime}
              onChange={(val) => updateField('listeningTime', val)}
            />

            <ChipSelector
              label="What are your go-to moods?"
              hint={`${profile.listeningMood.length} selected`}
              options={MOOD_OPTIONS}
              value={profile.listeningMood}
              onChange={(val) => updateField('listeningMood', val)}
              multi
            />

            <ChipSelector
              label="What's your main listening setup?"
              options={DEVICE_OPTIONS}
              value={profile.listeningDevice}
              onChange={(val) => updateField('listeningDevice', val)}
            />

            <ChipSelector
              label="How do you usually discover new music?"
              options={DISCOVERY_OPTIONS}
              value={profile.discoveryStyle}
              onChange={(val) => updateField('discoveryStyle', val)}
            />

            <ChipSelector
              label="What hooks you first in a track?"
              options={SOUND_FOCUS_OPTIONS}
              value={profile.soundPreference}
              onChange={(val) => updateField('soundPreference', val)}
            />
          </SectionCard>

          {/* Section 4: Fun Music Prompts */}
          <SectionCard
            icon="bi-stars"
            title="Music Personality Prompts"
            subtitle="A few extra questions to round out your listener card."
          >
            <TextQuestion
              id="profile-dream-concert"
              label="Dream live concert or festival headliner?"
              value={profile.dreamConcert}
              onChange={(val) => updateField('dreamConcert', val)}
              placeholder="e.g. Daft Punk live at Red Rocks"
              maxLength={160}
            />

            <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
              <TextQuestion
                id="profile-guilty-pleasure"
                label="What's your guilty pleasure song or artist?"
                value={profile.guiltyPleasure}
                onChange={(val) => updateField('guiltyPleasure', val)}
                placeholder="No judgment here..."
                maxLength={160}
              />
              <TextQuestion
                id="profile-first-memory"
                label="First song or album you remember loving?"
                value={profile.firstMemory}
                onChange={(val) => updateField('firstMemory', val)}
                placeholder="e.g. Hybrid Theory, Thriller..."
                maxLength={160}
              />
            </div>
          </SectionCard>

          {/* Footer Save Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-am-border bg-am-surface px-5 py-4 shadow-xs">
            <div className="text-[12.5px] text-am-text-secondary">
              {lastSavedAt
                ? `Last saved ${new Date(lastSavedAt).toLocaleTimeString()}`
                : isAuthenticated
                  ? 'Changes sync to your account when saved.'
                  : 'Changes are saved locally in your browser.'}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                className="cursor-pointer rounded-full border border-am-border bg-transparent px-4 py-2 text-[12.5px] font-medium text-am-text-secondary transition-colors hover:bg-am-hover hover:text-am-text"
              >
                Clear Answers
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-am-accent px-5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <i
                  className={`bi ${isSaving ? 'bi-arrow-repeat animate-spin' : 'bi-check2-circle'}`}
                  aria-hidden="true"
                />
                <span>{isSaving ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
};

export default ProfilePage;
