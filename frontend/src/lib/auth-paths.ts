const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

export type LoginRedirectReason = 'session_expired';

export function normalizeLoginReason(reason?: string | null): LoginRedirectReason | undefined {
  return reason === 'session_expired' ? 'session_expired' : undefined;
}

export function normalizeNextPath(nextPath?: string | null, fallback = '/todos') {
  if (!nextPath) {
    return fallback;
  }

  const trimmedPath = nextPath.trim();
  if (
    !trimmedPath.startsWith('/') ||
    trimmedPath.startsWith('//') ||
    trimmedPath.startsWith('/\\') ||
    trimmedPath === '/auth' ||
    trimmedPath.startsWith('/auth/') ||
    trimmedPath.startsWith('/auth?') ||
    trimmedPath.includes('\\') ||
    CONTROL_CHAR_PATTERN.test(trimmedPath)
  ) {
    return fallback;
  }

  return trimmedPath;
}

export function buildLoginPath(nextPath?: string | null, reason?: LoginRedirectReason) {
  const normalizedNextPath = normalizeNextPath(nextPath);
  const params = new URLSearchParams({ next: normalizedNextPath });
  if (reason) {
    params.set('reason', reason);
  }

  return `/auth/login?${params.toString()}`;
}
