import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:8000';
});

vi.mock('@/lib/supabase', () => ({
  clearCachedSession: vi.fn(),
  getCachedAccessToken: vi.fn(() => null),
  getSessionSnapshot: vi.fn(async () => null),
}));

import { getApiErrorDetail } from '@/lib/api';

function makeAxiosError(data: unknown, status = 422): AxiosError {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    data,
    status,
    statusText: 'Unprocessable Entity',
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

describe('getApiErrorDetail', () => {
  it('returns trimmed string detail directly', () => {
    expect(getApiErrorDetail(makeAxiosError({ detail: 'Todo not found' }, 404))).toBe(
      'Todo not found',
    );
  });

  it('safely formats FastAPI 422 validation error arrays into a string', () => {
    const error = makeAxiosError({
      detail: [
        { type: 'value_error', loc: ['body', 'priority'], msg: 'priority cannot be null' },
        {
          type: 'string_too_long',
          loc: ['body', 'title'],
          msg: 'String should have at most 200 characters',
        },
      ],
    });
    expect(getApiErrorDetail(error)).toBe(
      'priority cannot be null, String should have at most 200 characters',
    );
  });

  it('returns undefined for non-string, non-array object details', () => {
    expect(getApiErrorDetail(makeAxiosError({ detail: { nested: true } }, 400))).toBeUndefined();
    expect(getApiErrorDetail(new Error('plain error'))).toBeUndefined();
  });
});
