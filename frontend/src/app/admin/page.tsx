import { redirect } from 'next/navigation';
import AdminDashboardView from '@/features/admin/AdminDashboardView';
import { AdminUnavailableNotice } from '@/features/admin/AdminUnavailableNotice';
import { buildLoginPath } from '@/lib/auth-paths';
import { getServerProfile, getServerUser } from '@/lib/supabase-server';

export default async function AdminPage() {
  const user = await getServerUser();

  if (!user) {
    redirect(buildLoginPath('/admin'));
  }

  let profile = null;
  try {
    profile = await getServerProfile();
  } catch {
    return <AdminUnavailableNotice />;
  }

  if (!profile) {
    redirect(buildLoginPath('/admin', 'session_expired'));
  }

  if (profile.role !== 'admin') {
    redirect('/todos');
  }

  return <AdminDashboardView />;
}
