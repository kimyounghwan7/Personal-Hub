import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';

const clearCachedSessionMock = vi.hoisted(() => vi.fn());

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_API_URL = 'http://localhost:8000';
});

vi.mock('@/lib/supabase', () => ({
  clearCachedSession: clearCachedSessionMock,
  getCachedAccessToken: vi.fn(() => null),
  getSessionSnapshot: vi.fn(async () => null),
}));

import api, { getApiErrorDetail } from '@/lib/api';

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

  it('passes only the failed Bearer token to clearCachedSession on 401 so newer sessions survive', async () => {
    clearCachedSessionMock.mockClear();
    const handlers = (
      api.interceptors.response as unknown as {
        handlers: Array<{ rejected?: (err: unknown) => Promise<never> }>;
      }
    ).handlers;
    const rejectedHandler = handlers.find((item) => typeof item.rejected === 'function')?.rejected;
    expect(rejectedHandler).toBeDefined();

    const stale401 = new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: { detail: 'Could not validate credentials' },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: {
        headers: new AxiosHeaders({ Authorization: 'Bearer stale-token-v1' }),
      },
    });

    await expect(rejectedHandler!(stale401)).rejects.toThrow();
    expect(clearCachedSessionMock).toHaveBeenCalledWith('stale-token-v1');

    clearCachedSessionMock.mockClear();
    const unauth401 = new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined, {
      data: { detail: 'Could not validate credentials' },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: {
        headers: new AxiosHeaders(),
      },
    });
    await expect(rejectedHandler!(unauth401)).rejects.toThrow();
    expect(clearCachedSessionMock).not.toHaveBeenCalled();
  });
});
