import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../auth/auth.js';
import { HttpError } from './errorHandler.js';

const resolveSession = async (req) => {
  if (!auth) return null;
  const sessionData = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!sessionData?.user) return null;
  return sessionData;
};

export const requireAuth = async (req, res, next) => {
  try {
    if (!auth) {
      return next(new HttpError(503, 'Authentication service is not configured', 'AUTH_UNCONFIGURED'));
    }
    const sessionData = await resolveSession(req);
    if (!sessionData) {
      return next(new HttpError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    req.user = sessionData.user;
    req.session = sessionData.session;
    return next();
  } catch (err) {
    return next(err);
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    const sessionData = await resolveSession(req);
    req.user = sessionData?.user || null;
    req.session = sessionData?.session || null;
  } catch (err) {
    console.warn('[Auth] optionalAuth failed:', err.message);
    req.user = null;
    req.session = null;
  }
  return next();
};
