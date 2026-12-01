const normalizeOrigin = (value) => {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
};

const configuredOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

export const frontendOrigin = configuredOrigins[0] || 'http://localhost:5173';

export const allowedOrigins = new Set([
  ...configuredOrigins,
  frontendOrigin,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

export const trustedOrigins = Array.from(allowedOrigins);

export const resolveAllowedRedirect = (rawUrl, fallback = frontendOrigin) => {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!allowedOrigins.has(parsed.origin)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
};
