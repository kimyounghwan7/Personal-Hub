import { redirect } from 'next/navigation';
import LoginView from '@/features/auth/LoginView';
import { normalizeNextPath } from '@/lib/auth-paths';
import { getServerUser } from '@/lib/supabase-server';

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: { next?: string };
}) {
  const nextPath = normalizeNextPath(searchParams?.next);
  const user = await getServerUser();

  if (user) {
    redirect(nextPath);
  }

  return <LoginView nextPath={nextPath} />;
}
