"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import api, { isUnauthorizedError } from '@/lib/api';
import { getSessionSnapshot, signOutLocalSession, subscribeToSessionChanges } from '@/lib/supabase';

export type AuthProfile = {
  id: string;
  email: string;
  role: string;
  is_approved: boolean;
  created_at: string | null;
};

type AuthContextValue = {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  session: Session | null;
  profile: AuthProfile | null;
  profileStatus: 'idle' | 'loading' | 'ready' | 'error';
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthContextValue['status']>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [profileStatus, setProfileStatus] = useState<AuthContextValue['profileStatus']>('idle');
  const activeSessionUserIdRef = useRef<string | null>(null);
  const activeAccessTokenRef = useRef<string | null>(null);
  const lastProfileUserIdRef = useRef<string | null>(null);
  const profileRequestFailedRef = useRef(false);
  const profileRequestSeqRef = useRef(0);

  const fetchProfile = useCallback(async (userId?: string, accessToken?: string) => {
    const requestSeq = ++profileRequestSeqRef.current;
    setProfileStatus('loading');

    try {
      const response = await api.post<AuthProfile>('/auth/profile-sync');
      if (profileRequestSeqRef.current !== requestSeq) {
        return;
      }
      if (userId && (activeSessionUserIdRef.current !== userId || response.data.id !== userId)) {
        return;
      }

      lastProfileUserIdRef.current = response.data.id;
      profileRequestFailedRef.current = false;
      setProfile(response.data);
      setProfileStatus('ready');
    } catch (error) {
      if (profileRequestSeqRef.current !== requestSeq) {
        return;
      }

      if (isUnauthorizedError(error)) {
        if (accessToken && activeAccessTokenRef.current && activeAccessTokenRef.current !== accessToken) {
          return;
        }
        activeSessionUserIdRef.current = null;
        activeAccessTokenRef.current = null;
        lastProfileUserIdRef.current = null;
        profileRequestFailedRef.current = false;
        setSession(null);
        setStatus('unauthenticated');
        setProfile(null);
        setProfileStatus('idle');
        await signOutLocalSession(accessToken);
        return;
      }

      profileRequestFailedRef.current = true;
      setProfile(null);
      setProfileStatus('error');
    }
  }, []);

  useEffect(() => {
    let active = true;

    const applySession = (nextSession: Session | null) => {
      if (!active) {
        return;
      }

      setSession(nextSession);

      if (!nextSession) {
        profileRequestSeqRef.current += 1;
        activeSessionUserIdRef.current = null;
        activeAccessTokenRef.current = null;
        lastProfileUserIdRef.current = null;
        profileRequestFailedRef.current = false;
        setStatus('unauthenticated');
        setProfile(null);
        setProfileStatus('idle');
        return;
      }

      const tokenChanged = activeAccessTokenRef.current !== nextSession.access_token;
      setStatus('authenticated');
      activeSessionUserIdRef.current = nextSession.user.id;
      activeAccessTokenRef.current = nextSession.access_token;

      if (
        lastProfileUserIdRef.current !== nextSession.user.id ||
        tokenChanged ||
        profileRequestFailedRef.current
      ) {
        void fetchProfile(nextSession.user.id, nextSession.access_token);
      }
    };

    void getSessionSnapshot().then(applySession);
    const unsubscribe = subscribeToSessionChanges(applySession);

    return () => {
      active = false;
      unsubscribe();
    };
  }, [fetchProfile]);

  const value = useMemo(
    () => ({
      status,
      session,
      profile,
      profileStatus,
      refreshProfile: () =>
        fetchProfile(
          activeSessionUserIdRef.current ?? undefined,
          activeAccessTokenRef.current ?? undefined,
        ),
    }),
    [fetchProfile, profile, profileStatus, session, status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }

  return context;
}
