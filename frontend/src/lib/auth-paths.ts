const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

export function normalizeNextPath(nextPath?: string | null, fallback = '/todos') {
  if (!nextPath) {
    return fallback;
  }

  const trimmedPath = nextPath.trim();
  if (
    !trimmedPath.startsWith('/') ||
    trimmedPath.startsWith('//') ||
    trimmedPath.startsWith('/\\') ||
    trimmedPath.includes('\\') ||
    CONTROL_CHAR_PATTERN.test(trimmedPath)
  ) {
    return fallback;
  }

  return trimmedPath;
}

export function buildLoginPath(nextPath?: string | null) {
  const normalizedNextPath = normalizeNextPath(nextPath);
  const params = new URLSearchParams({ next: normalizedNextPath });

  return `/auth/login?${params.toString()}`;
}
