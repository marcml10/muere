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
    signInWithGoogle,
    signOut,
  } = useAuth();

  return (
    <main className="main-content">
      <div className="max-w-[800px]">
        <header className="header mb-8 !justify-start gap-3.5">
          <PageBackButton onBack={onBack} disabled={!canGoBack} />
          <h1 className="m-0 text-[32px] font-bold text-am-text">Settings</h1>
        </header>

        {/* Account & Library Sync */}
        <section className="mb-6 rounded-xl border border-am-border bg-am-surface px-6 py-5">
          <h2 className="mb-4 flex items-center gap-2.5 text-[18px] font-semibold text-am-text">
            <i className="bi bi-person-circle text-am-accent" aria-hidden="true" />
            Account & Library Sync
          </h2>

          {isAuthLoading ? (
            <div className="py-3 text-[14px] text-am-text-secondary">Loading account...</div>
          ) : isAuthenticated ? (
            <div className="flex flex-wrap items-center justify-between gap-4 py-2">
              <div className="flex items-center gap-3.5">
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 rounded-full object-cover"
                  />
                ) : (
                  <div className="grid h-11 w-11 place-items-center rounded-full bg-am-accent text-[16px] font-bold text-white">
                    {(user.name || user.email || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="text-[15px] font-semibold text-am-text">{user.name}</div>
                  <div className="text-[13px] text-am-text-secondary">{user.email}</div>
                  {syncedSnapshot?.syncedAt && (
                    <div className="mt-0.5 text-[12px] text-am-text-secondary">
                      Last synced at {new Date(syncedSnapshot.syncedAt).toLocaleTimeString()}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={syncNow}
                  disabled={isSyncing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-am-border bg-zinc-900/[0.04] px-4 py-2 text-[13px] font-medium text-am-text transition-colors hover:bg-zinc-900/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <i className={`bi ${isSyncing ? 'bi-arrow-repeat animate-spin' : 'bi-cloud-check'}`} aria-hidden="true" />
                  <span>{isSyncing ? 'Syncing...' : 'Sync now'}</span>
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 bg-am-accent px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 py-2">
              <div>
                <div className="text-[15px] font-medium text-am-text">Guest mode</div>
                <div className="mt-0.5 text-[13px] text-am-text-secondary">
                  Sign in with Google to back up and sync your likes, playlists, and listening history.
                </div>
              </div>
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-am-accent px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                <i className="bi bi-google" aria-hidden="true" />
                <span>Sign in with Google</span>
              </button>
            </div>
          )}

          {syncError && (
            <p className="mt-3 mb-0 text-[13px] text-am-danger" role="alert">
              Sync error: {syncError}
            </p>
          )}
        </section>

        {/* About */}
        <section className="mb-6 rounded-xl border border-am-border bg-am-surface px-6 py-5">
          <h2 className="mb-4 flex items-center gap-2.5 text-[18px] font-semibold text-am-text">
            <i className="bi bi-info-circle text-am-accent" aria-hidden="true" />
            About
          </h2>

          <div className="flex items-center justify-between py-3">
            <div>
              <div className="text-[15px] font-medium text-am-text">Muer Music Web Player</div>
              <div className="mt-0.5 text-[13px] text-am-text-secondary">Version 1.0.0</div>
            </div>
            <div className="text-[14px] font-medium text-am-accent">Up to date</div>
          </div>
        </section>
      </div>
    </main>
  );
};

export default SettingsPage;
