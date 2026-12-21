"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SegmentedToggle } from '@/components/ui/segmented-toggle';
import type { LoginRedirectReason } from '@/lib/auth-paths';
import { signOutLocalSession, supabase, waitForPendingLocalSignOut } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

type AuthMode = 'signin' | 'signup';

const GENERIC_SIGN_IN_ERROR = 'Authentication failed. Please check your credentials and try again.';
const GENERIC_SIGN_UP_ERROR = 'Unable to complete sign up right now. Please try again.';
const SESSION_EXPIRED_MESSAGE =
  'Your previous session expired or could not be verified. Please sign in again.';
const SIGN_UP_CONFIRMATION_MESSAGE =
  'Registration submitted. Check your email for verification, then wait for administrator approval.';

function getSafeAuthMessage(isSignUp: boolean) {
  return isSignUp ? GENERIC_SIGN_UP_ERROR : GENERIC_SIGN_IN_ERROR;
}

export default function LoginView({
  nextPath,
  reason,
}: {
  nextPath: string;
  reason?: LoginRedirectReason;
}) {
  const router = useRouter();
  const { status, profileStatus } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [loading, setLoading] = useState(false);
  const [expiredPurgeReady, setExpiredPurgeReady] = useState(reason !== 'session_expired');
  const [message, setMessage] = useState(
    reason === 'session_expired' ? SESSION_EXPIRED_MESSAGE : '',
  );
  const [messageTone, setMessageTone] = useState<'error' | 'success'>('error');

  const isSignUp = authMode === 'signup';

  useEffect(() => {
    if (reason !== 'session_expired') {
      setExpiredPurgeReady(true);
      return;
    }

    let mounted = true;
    setExpiredPurgeReady(false);
    void signOutLocalSession().finally(() => {
      if (mounted) {
        setExpiredPurgeReady(true);
      }
    });

    return () => {
      mounted = false;
    };
  }, [reason]);

  useEffect(() => {
    if (!expiredPurgeReady) {
      return;
    }
    if (status === 'authenticated' && profileStatus === 'ready') {
      router.replace(nextPath);
      router.refresh();
    }
  }, [expiredPurgeReady, nextPath, profileStatus, router, status]);

  const handleEmailAuth = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await waitForPendingLocalSignOut();
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;

        const hasRealUser = Boolean(data.user?.id) && (data.user?.identities?.length ?? 0) > 0;

        if (data.session && hasRealUser) {
          router.replace(nextPath);
          router.refresh();
        } else {
          setMessageTone('success');
          setMessage(SIGN_UP_CONFIRMATION_MESSAGE);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;

        router.replace(nextPath);
        router.refresh();
      }
    } catch {
      setMessageTone('error');
      setMessage(getSafeAuthMessage(isSignUp));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setMessage('');
    await waitForPendingLocalSignOut();

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${nextPath}`,
      },
    });

    if (error) {
      setMessageTone('error');
      setMessage(GENERIC_SIGN_IN_ERROR);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen px-4 pt-20 pb-12 bg-subtle-grid">
      <Card className="w-full max-w-md bg-card border-border surface-elevated rounded-2xl">
        <CardHeader className="text-center pb-4 pt-7">
          <div className="mx-auto mb-3.5 flex items-center justify-center">
            <BrandMark size="xl" variant="filled" />
          </div>
          <CardTitle className="text-2xl font-semibold tracking-tight text-foreground">
            {isSignUp ? 'Create Your Account' : 'Welcome Back'}
          </CardTitle>
          <CardDescription className="pt-1 text-muted-foreground">
            {isSignUp
              ? 'Register for Personal Hub (requires administrator approval)'
              : 'Sign in to access your tasks and calendar workspace'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <SegmentedToggle<AuthMode>
            value={authMode}
            onChange={(nextMode) => {
              setAuthMode(nextMode);
              setMessage('');
            }}
            size="md"
            className="w-full grid grid-cols-2"
            options={[
              { value: 'signin', label: 'Sign In' },
              { value: 'signup', label: 'Create Account' },
            ]}
          />

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleLogin}
            className="w-full h-10"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.49-1.71 4.38-5.27 4.38-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.14 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.04-.13-1.27z"
              />
            </svg>
            Continue with Google
          </Button>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-muted-foreground text-[11px] uppercase tracking-widest">
              or email
            </span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="flex items-center gap-1.5 text-foreground">
                <Mail className="h-3.5 w-3.5 text-primary-ink" />
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="flex items-center gap-1.5 text-foreground">
                <KeyRound className="h-3.5 w-3.5 text-primary-ink" />
                Password
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={6}
                placeholder="At least 6 characters"
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full h-10">
              {loading ? 'Processing…' : isSignUp ? 'Create Account' : 'Sign In to Workspace'}
            </Button>
          </form>

          {message && (
            <div
              className={`p-3 rounded-lg text-xs leading-relaxed text-center border ${
                messageTone === 'success'
                  ? 'bg-secondary text-secondary-foreground border-secondary-border'
                  : 'bg-destructive-soft text-destructive border-destructive-border'
              }`}
            >
              {message}
            </div>
          )}

          <div className="pt-1 flex items-center justify-center">
            <Badge variant="outline" className="text-[11px] font-normal py-1 px-3">
              <ShieldCheck className="h-3.5 w-3.5 text-primary-ink" />
              Protected by Supabase Auth &amp; Admin RBAC
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
