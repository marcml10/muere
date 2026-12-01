import { useAuth } from '../playback/AuthContext';
import PageBackButton from '../components/PageBackButton';

const SettingsPage = ({ onBack, canGoBack = true } = {}) => {
  const {
    user,
    isAuthenticated,
    isAuthLoading,
    isSyncing,
    syncError,
    syncedSnapshot,
    syncNow,
    openLoginDialog,
    signOut,
  } = useAuth();

  return (
    <main className="main-content">
      <div className="mx-auto max-w-[820px] space-y-6 pb-8">
        <header className="flex items-center gap-3.5">
          <PageBackButton onBack={onBack} disabled={!canGoBack} compact />
          <div>
            <h1 className="m-0 text-[28px] font-extrabold tracking-tight text-white sm:text-[32px]">
              Settings
            </h1>
            <p className="mt-0.5 mb-0 text-[13px] text-[#b3b3b3]">
              Manage your account connection and cross-device library sync.
            </p>
          </div>
        </header>

        {/* Account & Library Sync */}
        <section className="rounded-xl border border-white/10 bg-[#181818] p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 flex items-center gap-2.5 text-[17px] font-bold text-white">
              <i className="bi bi-person-circle text-[#1db954]" aria-hidden="true" />
              Account &amp; Library Sync
            </h2>
            {syncedSnapshot?.syncedAt && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#242424] px-3 py-1 text-[11.5px] font-medium text-[#b3b3b3]">
                <span className="h-2 w-2 rounded-full bg-[#1db954]" aria-hidden="true" />
                Last synced {new Date(syncedSnapshot.syncedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          {isAuthLoading ? (
            <div className="py-3 text-[13.5px] text-[#b3b3b3]">Loading account...</div>
          ) : isAuthenticated ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#201f1f] p-4">
              <div className="flex items-center gap-3.5">
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 rounded-full object-cover ring-2 ring-[#1db954]/60"
                  />
                ) : (
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-[#1db954] text-[17px] font-extrabold text-black">
                    {(user.name || user.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="text-[15px] font-bold text-white">{user.name}</div>
                  <div className="text-[13px] text-[#b3b3b3]">{user.email}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={syncNow}
                  disabled={isSyncing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#282828] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#333333] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <i
                    className={`bi ${isSyncing ? 'bi-arrow-repeat animate-spin text-[#1db954]' : 'bi-cloud-check text-[#1db954]'}`}
                    aria-hidden="true"
                  />
                  <span>{isSyncing ? 'Syncing...' : 'Sync now'}</span>
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-white px-4 py-2 text-[13px] font-bold text-black transition-transform hover:scale-105"
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#201f1f] p-4">
              <div>
                <div className="text-[15px] font-bold text-white">Guest mode</div>
                <div className="mt-0.5 text-[13px] text-[#b3b3b3]">
                  Sign in with Google to back up and sync your likes, playlists, and listening history.
                </div>
              </div>
              <button
                type="button"
                onClick={openLoginDialog}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-[#1db954] px-5 py-2.5 text-[13px] font-bold text-black transition-transform hover:scale-105 hover:bg-[#1ed760]"
              >
                <i className="bi bi-box-arrow-in-right" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            </div>
          )}

          {syncError && (
            <p className="mt-3 mb-0 text-[13px] text-[#ff767b]" role="alert">
              Sync error: {syncError}
            </p>
          )}
        </section>

        {/* About */}
        <section className="rounded-xl border border-white/10 bg-[#181818] p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2.5 text-[17px] font-bold text-white">
            <i className="bi bi-info-circle text-[#1db954]" aria-hidden="true" />
            About
          </h2>

          <div className="flex items-center justify-between rounded-xl bg-[#201f1f] px-4 py-3.5">
            <div>
              <div className="text-[15px] font-bold text-white">Muer Music Web Player</div>
              <div className="mt-0.5 font-mono text-[12px] text-[#b3b3b3]">Version 1.0.0</div>
            </div>
            <span className="rounded-full bg-[#1db954]/15 px-3 py-1 text-[12px] font-bold text-[#1db954]">
              Up to date
            </span>
          </div>
        </section>
      </div>
    </main>
  );
};

export default SettingsPage;
