import { useEffect, useState } from 'react';
import { useAuth } from '../playback/AuthContext';

const INCLUDED_FEATURES = [
  'Sync Liked Songs & Liked Artists',
  'Cloud Playlists across devices',
  'Personalized Taste Profile & History',
];

const LoginDialog = () => {
  const { isLoginDialogOpen, closeLoginDialog, signInWithGoogle, authError: callbackAuthError } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState(null);
  const authError = localError || callbackAuthError;

  useEffect(() => {
    if (!isLoginDialogOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeLoginDialog();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLoginDialogOpen, closeLoginDialog]);

  if (!isLoginDialogOpen) return null;

  const handleClose = () => {
    setLocalError(null);
    setIsSubmitting(false);
    closeLoginDialog();
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setIsSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      setLocalError(error?.message || 'Unable to start Google sign-in right now.');
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-[200] grid place-items-center bg-[#0e0e0e]/80 p-4 backdrop-blur-md"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="muer-login-dialog-title"
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-[440px] overflow-hidden rounded-2xl border border-white/10 bg-[#181818] p-7 text-white shadow-[0_24px_64px_rgba(0,0,0,0.85)] sm:p-8"
      >
        {/* Ambient Emerald Top Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-44 w-80 -translate-x-1/2 rounded-full bg-[#1db954]/20 blur-3xl"
        />

        {/* Top-right Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close sign-in dialog"
          className="absolute top-4 right-4 grid h-9 w-9 cursor-pointer place-items-center rounded-full border-0 bg-[#2a2a2a]/80 text-[#b3b3b3] transition-colors hover:bg-[#353534] hover:text-white"
        >
          <i className="bi bi-x-lg text-[14px]" aria-hidden="true" />
        </button>

        <div className="relative flex flex-col">
          {/* Brand Header */}
          <div className="mb-6 flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1db954]/15 text-[#1db954]">
              <i className="bi bi-soundwave text-[20px]" aria-hidden="true" />
            </span>
            <span className="text-[19px] font-extrabold tracking-tight text-white">Muer</span>
          </div>

          <h2
            id="muer-login-dialog-title"
            className="m-0 mb-2 text-[26px] leading-tight font-extrabold tracking-tight text-white"
          >
            Sign in to Muer
          </h2>
          <p className="m-0 mb-6 text-[14px] leading-relaxed text-[#b3b3b3]">
            Sync your Liked Songs, Liked Artists, custom Playlists, Listening History, and Music
            Profile seamlessly across every device.
          </p>

          {authError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#ff767b]/35 bg-[#ff767b]/15 px-3.5 py-2.5 text-[12.5px] font-medium text-[#ffb4ab]"
            >
              {authError}
            </div>
          )}

          {/* Primary Google Sign-In CTA */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSubmitting}
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border-0 bg-[#e5e2e1] px-5 text-[13.5px] font-bold text-[#121212] shadow-md transition-all hover:scale-[1.01] hover:bg-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
              <path
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                fill="#4285F4"
              />
              <path
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                fill="#34A853"
              />
              <path
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                fill="#FBBC05"
              />
              <path
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                fill="#EA4335"
              />
            </svg>
            <span>{isSubmitting ? 'Redirecting to Google...' : 'Continue with Google'}</span>
          </button>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[11px] font-semibold tracking-wider text-[#b3b3b3]/75 uppercase">
              Included
            </span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          {/* Value Props */}
          <ul className="m-0 mb-6 flex list-none flex-col gap-2.5 p-0">
            {INCLUDED_FEATURES.map((feature) => (
              <li key={feature} className="flex items-center gap-2.5 text-[13.5px] text-[#e5e2e1]">
                <i className="bi bi-check-circle-fill text-[16px] text-[#1db954]" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          {/* Secondary Guest Action */}
          <button
            type="button"
            onClick={handleClose}
            className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#2a2a2a] text-[13px] font-bold text-white transition-colors hover:bg-[#353534]"
          >
            Continue as Guest
          </button>

          <p className="mt-5 mb-0 text-center text-[11.5px] leading-relaxed text-[#b3b3b3]/75">
            Guest sessions are stored locally. Sign in anytime to back up your library and listening profile.
          </p>
        </div>
      </section>
    </div>
  );
};

export default LoginDialog;
