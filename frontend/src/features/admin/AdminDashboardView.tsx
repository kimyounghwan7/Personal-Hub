"use client";

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, Clock, ShieldAlert, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { EmptyState } from '@/components/molecules/EmptyState';
import { StatTile } from '@/components/molecules/StatTile';
import { StatusCard } from '@/components/molecules/StatusCard';
import { Badge } from '@/components/ui/badge';
import { BrandMark } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import api, { getApiErrorDetail, isPendingApprovalError, isUnauthorizedError } from '@/lib/api';
import { buildLoginPath } from '@/lib/auth-paths';
import { signOutLocalSession } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

type AdminUserRecord = {
  id: string;
  email: string;
  role: string;
  is_approved: boolean;
  created_at: string | null;
};

function formatJoinedDate(createdAt: string | null): string {
  if (!createdAt) return '—';
  const parsedDate = new Date(createdAt);
  if (Number.isNaN(parsedDate.getTime())) return '—';
  return parsedDate.toLocaleDateString();
}

export default function AdminDashboardView() {
  const router = useRouter();
  const { profile: currentProfile } = useAuth();
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const redirectToExpiredLogin = useCallback(async () => {
    await signOutLocalSession();
    router.replace(buildLoginPath('/admin', 'session_expired'));
    router.refresh();
  }, [router]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get<AdminUserRecord[]>('/admin/users');
      setUsers(response.data || []);
    } catch (requestError) {
      if (isUnauthorizedError(requestError)) {
        await redirectToExpiredLogin();
        return;
      }

      if (isPendingApprovalError(requestError)) {
        setError('Your account is still waiting for admin approval.');
        return;
      }

      setError('You do not have permission to access the admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [redirectToExpiredLogin]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Are you sure you want to completely delete this user and all their data?')) {
      return;
    }
    setActionError(null);

    try {
      await api.delete(`/admin/users/${userId}`);
      setUsers((currentUsers) => currentUsers.filter((user) => user.id !== userId));
    } catch (requestError) {
      if (isUnauthorizedError(requestError)) {
        await redirectToExpiredLogin();
        return;
      }
      setActionError(getApiErrorDetail(requestError) ?? 'Failed to delete user.');
    }
  };

  const handleApproveUser = async (userId: string) => {
    setActionError(null);
    try {
      await api.patch(`/admin/users/${userId}/approve`);
      setUsers((currentUsers) =>
        currentUsers.map((user) => (user.id === userId ? { ...user, is_approved: true } : user)),
      );
    } catch (requestError) {
      if (isUnauthorizedError(requestError)) {
        await redirectToExpiredLogin();
        return;
      }
      setActionError(getApiErrorDetail(requestError) ?? 'Failed to approve user.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen px-4 bg-subtle-grid">
        <Badge variant="outline" className="py-2 px-4 text-sm bg-card">
          <span className="h-2 w-2 rounded-full bg-primary-border animate-pulse" />
          Loading admin dashboard…
        </Badge>
      </div>
    );
  }

  if (error) {
    return (
      <StatusCard
        icon={<ShieldAlert className="h-10 w-10 text-destructive" />}
        title="Admin access unavailable"
        description={error}
      />
    );
  }

  const approvedCount = users.filter((user) => user.is_approved).length;
  const pendingCount = users.length - approvedCount;

  return (
    <div className="min-h-screen bg-subtle-grid pt-20 pb-16 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        {actionError ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-destructive-border bg-destructive-soft px-4 py-3 text-xs font-medium text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="rounded-md p-1 hover:bg-destructive/10 transition-colors"
              aria-label="Dismiss error message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatTile
            label="Registered Accounts"
            value={users.length}
            icon={<Users className="h-5 w-5" />}
            tone="neutral"
          />
          <StatTile
            label="Approved Active"
            value={approvedCount}
            icon={<ShieldCheck className="h-5 w-5" />}
            tone="primary"
          />
          <StatTile
            label="Pending Approval"
            value={pendingCount}
            icon={<Clock className="h-5 w-5" />}
            tone="warning"
          />
        </div>

        <Card className="bg-card border-border surface-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-3">
              <BrandMark size="md" variant="filled" />
              <div>
                <CardTitle className="text-xl sm:text-2xl font-semibold text-foreground">
                  Admin Dashboard — User Access Control
                </CardTitle>
                <CardDescription className="mt-1 text-muted-foreground">
                  Approve pending registrations and enforce role-based access boundaries.
                </CardDescription>
              </div>
            </div>
            <Badge variant="default">{users.length} Total</Badge>
          </CardHeader>

          <CardContent>
            {users.length === 0 ? (
              <EmptyState
                icon={<Users className="h-7 w-7" />}
                message="No registered accounts found yet."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => {
                    const isSelfOrAdmin = user.id === currentProfile?.id || user.role === 'admin';
                    return (
                      <TableRow key={user.id}>
                        <TableCell className="text-muted-foreground font-mono text-xs">
                          {user.id.slice(0, 8)}...
                        </TableCell>
                        <TableCell className="font-medium text-foreground">{user.email}</TableCell>
                        <TableCell>
                          <Badge variant={user.role === 'admin' ? 'default' : 'outline'}>
                            {user.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {user.is_approved ? (
                            <Badge variant="success">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary-border" />
                              Approved
                            </Badge>
                          ) : (
                            <Badge variant="warning">
                              <span className="w-1.5 h-1.5 rounded-full bg-warning animate-pulse" />
                              Pending
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatJoinedDate(user.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {!user.is_approved && (
                              <Button
                                variant="success"
                                size="sm"
                                onClick={() => {
                                  void handleApproveUser(user.id);
                                }}
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </Button>
                            )}
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => {
                                void handleDeleteUser(user.id);
                              }}
                              disabled={isSelfOrAdmin}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
