import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const replaceMock = vi.fn();
const refreshMock = vi.fn();
const signOutLocalSessionMock = vi.fn(async (): Promise<void> => {});
const mockAuthState = {
  status: 'unauthenticated' as 'loading' | 'authenticated' | 'unauthenticated',
  profileStatus: 'idle' as 'idle' | 'loading' | 'ready' | 'error',
};

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: replaceMock,
    refresh: refreshMock,
  }),
}));

vi.mock('@/lib/supabase', () => ({
  signOutLocalSession: () => signOutLocalSessionMock(),
  waitForPendingLocalSignOut: vi.fn(async () => undefined),
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signInWithOAuth: vi.fn(),
    },
  },
}));

vi.mock('@/providers/AuthProvider', () => ({
  useAuth: () => mockAuthState,
}));

import LoginView from '@/features/auth/LoginView';

describe('LoginView session loop prevention', () => {
  beforeEach(() => {
    replaceMock.mockReset();
    refreshMock.mockReset();
    signOutLocalSessionMock.mockClear();
    mockAuthState.status = 'unauthenticated';
    mockAuthState.profileStatus = 'idle';
  });

  it('does not redirect while backend profile verification is still loading', () => {
    mockAuthState.status = 'authenticated';
    mockAuthState.profileStatus = 'loading';

    render(<LoginView nextPath="/todos" />);

    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('redirects to nextPath only after backend profileStatus becomes ready', () => {
    mockAuthState.status = 'authenticated';
    mockAuthState.profileStatus = 'ready';

    render(<LoginView nextPath="/todos" />);

    expect(replaceMock).toHaveBeenCalledWith('/todos');
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it('purges local session cookie and displays notice when reason is session_expired', () => {
    render(<LoginView nextPath="/admin" reason="session_expired" />);

    expect(signOutLocalSessionMock).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/Your previous session expired or could not be verified/i),
    ).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('blocks immediate redirect race when mounted with session_expired while stale auth state is still ready', () => {
    let resolveSignOut: (() => void) | undefined;
    signOutLocalSessionMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveSignOut = resolve;
        }),
    );
    mockAuthState.status = 'authenticated';
    mockAuthState.profileStatus = 'ready';

    render(<LoginView nextPath="/todos" reason="session_expired" />);

    expect(signOutLocalSessionMock).toHaveBeenCalledTimes(1);
    expect(replaceMock).not.toHaveBeenCalled();
    if (resolveSignOut) {
      resolveSignOut();
    }
  });
});
