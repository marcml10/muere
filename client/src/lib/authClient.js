import { createAuthClient } from 'better-auth/react';
import { API_BASE_URL } from './api';

export const authClient = createAuthClient({
  baseURL: API_BASE_URL,
  fetchOptions: {
    credentials: 'include',
  },
});

export const signInWithGoogle = () =>
  authClient.signIn.social({
    provider: 'google',
    callbackURL: window.location.origin,
  });

export const signOutUser = () => authClient.signOut();
