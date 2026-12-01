import { createAuthClient } from 'better-auth/react';
import { oneTimeTokenClient } from 'better-auth/client/plugins';
import { API_BASE_URL, clearAuthToken, getAuthToken, setAuthToken } from './api';

const readRequestAuthHeader = (headers) => {
  if (!headers) return null;
  if (typeof headers.get === 'function') {
    return headers.get('authorization');
  }
  return headers.authorization || headers.Authorization || null;
};

const extractAuthCallbackParams = () => {
  if (typeof window === 'undefined') {
    return { ott: null, authError: null };
  }

  let ott = null;
  let authError = null;
  let nextHash = window.location.hash;
  let urlChanged = false;

  const rawHash = window.location.hash.replace(/^#/, '');
  if (rawHash && /(?:^|&)ott=/.test(rawHash)) {
    const hashParams = new URLSearchParams(rawHash);
    ott = hashParams.get('ott');
    hashParams.delete('ott');
    const remaining = hashParams.toString();
    nextHash = remaining ? `#${remaining}` : '';
    urlChanged = true;
  }

  const searchParams = new URLSearchParams(window.location.search);
  const rawError = searchParams.get('auth_error') || searchParams.get('error');
  if (rawError) {
    authError = searchParams.get('error_description') || rawError;
    searchParams.delete('auth_error');
    searchParams.delete('error');
    searchParams.delete('error_description');
    urlChanged = true;
  }

  if (urlChanged) {
    const nextSearch = searchParams.toString();
    const cleanedUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${nextHash}`;
    window.history.replaceState(window.history.state, '', cleanedUrl);
  }

  return { ott, authError };
};

const initialCallbackParams = extractAuthCallbackParams();

export const authClient = createAuthClient({
  baseURL: API_BASE_URL,
  plugins: [oneTimeTokenClient()],
  fetchOptions: {
    credentials: 'include',
    auth: {
      type: 'Bearer',
      token: () => getAuthToken() || undefined,
    },
    onSuccess: (ctx) => {
      const authToken = ctx.response.headers.get('set-auth-token');
      if (authToken) {
        setAuthToken(authToken);
      }

      const requestUrl = ctx.request?.url ? String(ctx.request.url) : '';
      if (requestUrl.includes('/sign-out')) {
        clearAuthToken();
      } else if (
        requestUrl.includes('/get-session') &&
        ctx.data === null &&
        readRequestAuthHeader(ctx.request?.headers)
      ) {
        clearAuthToken();
      }
    },
  },
});

let ottExchangePromise = null;

export const hasPendingAuthCallback = () => Boolean(initialCallbackParams.ott);

export const getInitialAuthError = () => initialCallbackParams.authError;

export const completePendingAuth = () => {
  if (!initialCallbackParams.ott) {
    return Promise.resolve({ ok: true, exchanged: false });
  }
  if (ottExchangePromise) {
    return ottExchangePromise;
  }

  const ott = initialCallbackParams.ott;
  ottExchangePromise = (async () => {
    const result = await authClient.oneTimeToken.verify({ token: ott });
    if (result?.error) {
      throw new Error(result.error.message || 'Unable to complete sign-in.');
    }
    const fallbackToken = result?.data?.session?.token;
    if (!getAuthToken() && fallbackToken) {
      setAuthToken(fallbackToken);
    }
    return { ok: true, exchanged: true };
  })();

  return ottExchangePromise;
};

export const signInWithGoogle = () => {
  const startUrl = new URL(`${API_BASE_URL}/api/auth/google/start`);
  startUrl.searchParams.set('callbackURL', window.location.origin);
  window.location.assign(startUrl.toString());
};

export const signOutUser = async () => {
  try {
    return await authClient.signOut();
  } finally {
    clearAuthToken();
  }
};
