"use client";

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Calendar, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { clearCachedSession, supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { profile, profileStatus, status } = useAuth();

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      clearCachedSession();
    }
    router.replace('/');
    router.refresh();
  };

  const isTodosActive = pathname?.startsWith('/todos');
  const isAdminActive = pathname?.startsWith('/admin');

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-border/90 bg-card/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex justify-between items-center">
        <Link href="/" className="group flex items-center gap-2.5">
          <BrandMark
            size="md"
            variant="filled"
            className="transition-transform duration-150 group-hover:scale-105"
          />
          <span className="font-semibold text-[15px] tracking-tight text-foreground">
            Personal<span className="text-primary-ink">Hub</span>
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-2 text-sm font-medium">
          <Button
            asChild
            variant={isTodosActive ? 'secondary' : 'ghost'}
            size="sm"
            className="px-3"
          >
            <Link href="/todos">
              <Calendar className="h-3.5 w-3.5 text-primary-ink" />
              Workspace
            </Link>
          </Button>

          {profileStatus === 'ready' && profile?.role === 'admin' && (
            <Button
              asChild
              variant={isAdminActive ? 'secondary' : 'outline'}
              size="sm"
              className="px-3"
            >
              <Link href="/admin">
                <ShieldCheck className="h-3.5 w-3.5 text-primary-ink" />
                Admin
              </Link>
            </Button>
          )}

          {status === 'loading' ? (
            <Badge variant="outline" className="py-1 px-3">
              <span className="h-1.5 w-1.5 rounded-full bg-primary-border animate-pulse" />
              Syncing…
            </Badge>
          ) : status === 'authenticated' ? (
            <Button variant="outline" size="sm" onClick={handleLogout} className="px-3">
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </Button>
          ) : (
            <Button asChild variant="default" size="sm" className="px-3.5">
              <Link href="/auth/login">
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
