import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { bearer } from 'better-auth/plugins';
import { db } from '../database/database.js';
import * as schema from '../database/schema.js';

const frontendOrigin = process.env.FRONTEND_URL
  ? (/^https?:\/\//.test(process.env.FRONTEND_URL)
      ? process.env.FRONTEND_URL
      : `https://${process.env.FRONTEND_URL}`)
  : 'http://localhost:5173';

const trustedOrigins = Array.from(
  new Set([frontendOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'])
);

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
      baseURL:
        process.env.BETTER_AUTH_URL ||
        process.env.RENDER_EXTERNAL_URL ||
        'http://localhost:3000',
      secret: authSecret,
      trustedOrigins,
      plugins: [bearer()],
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
              partitioned: true,
            },
          }
        : undefined,
    })
  : null;

export default auth;
