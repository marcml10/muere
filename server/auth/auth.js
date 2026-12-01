import { createHash, randomBytes } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer, oneTimeToken } from 'better-auth/plugins';
import { db } from '../database/database.js';
import * as schema from '../database/schema.js';
import { resolveAllowedRedirect, trustedOrigins } from './origins.js';

const OTT_TTL_MS = 2 * 60 * 1000;

const hashOneTimeToken = (token) =>
  createHash('sha256').update(token).digest('base64url');

/**
 * Attaches a single-use, short-lived token to cross-origin OAuth callback redirects
 * via the URL hash fragment so SPAs can exchange it for a Bearer session token
 * even when browsers block third-party cookies.
 */
const crossDomainRedirectPlugin = () => ({
  id: 'cross-domain-redirect',
  hooks: {
    after: [
      {
        matcher: (context) => context.path === '/callback/:id',
        handler: createAuthMiddleware(async (ctx) => {
          const sessionToken = ctx.context.newSession?.session?.token;
          const location = ctx.context.responseHeaders?.get('location');
          if (!sessionToken || !location) return;

          const safeLocation = resolveAllowedRedirect(location, null);
          if (!safeLocation) return;

          const token = randomBytes(24).toString('base64url');
          await ctx.context.internalAdapter.createVerificationValue({
            identifier: `one-time-token:${hashOneTimeToken(token)}`,
            value: sessionToken,
            expiresAt: new Date(Date.now() + OTT_TTL_MS),
          });

          const redirectUrl = new URL(safeLocation);
          const existingHash = redirectUrl.hash.replace(/^#/, '');
          redirectUrl.hash = existingHash
            ? `${existingHash}&ott=${encodeURIComponent(token)}`
            : `ott=${encodeURIComponent(token)}`;
          ctx.setHeader('location', redirectUrl.toString());
        }),
      },
    ],
  },
});

const rawBaseURL =
  process.env.BETTER_AUTH_URL?.trim() ||
  process.env.RENDER_EXTERNAL_URL?.trim() ||
  'http://localhost:3000';
const baseURL = rawBaseURL.replace(/\/+$/, '');

const isProd = process.env.NODE_ENV === 'production';
const authSecret = process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_API_KEY;
const hasGoogleCreds = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const isAuthConfigured = () => Boolean(db && authSecret && hasGoogleCreds);

export const auth = db
  ? betterAuth({
      database: drizzleAdapter(db, {
        provider: 'pg',
        schema,
      }),
      baseURL,
      secret: authSecret,
      trustedOrigins,
      plugins: [
        bearer(),
        oneTimeToken({
          disableClientRequest: true,
          storeToken: 'hashed',
          expiresIn: 2,
        }),
        crossDomainRedirectPlugin(),
      ],
      socialProviders: hasGoogleCreds
        ? {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            },
          }
        : undefined,
      advanced: isProd
        ? {
            defaultCookieAttributes: {
              sameSite: 'none',
              secure: true,
            },
          }
        : undefined,
    })
  : null;

export default auth;
