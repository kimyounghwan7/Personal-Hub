import { redirect } from 'next/navigation';
import LoginView from '@/features/auth/LoginView';
import { normalizeLoginReason, normalizeNextPath } from '@/lib/auth-paths';
import { getServerUser } from '@/lib/supabase-server';

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: { next?: string; reason?: string };
}) {
  const nextPath = normalizeNextPath(searchParams?.next);
  const reason = normalizeLoginReason(searchParams?.reason);

  if (reason !== 'session_expired') {
    const user = await getServerUser();

    if (user) {
      redirect(nextPath);
    }
  }

  return <LoginView nextPath={nextPath} reason={reason} />;
}
