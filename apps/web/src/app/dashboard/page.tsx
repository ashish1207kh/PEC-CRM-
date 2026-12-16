'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Role } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import { ROLE_HOME_ROUTES } from '../../registry/screens';

export default function DashboardRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    apiFetch<{ role: Role }>('/auth/me')
      .then((me) => {
        if (!active) return;
        router.replace(ROLE_HOME_ROUTES[me.role] ?? '/student');
      })
      .catch(() => {
        if (active) router.replace('/login');
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg text-text">
      <div className="text-sm text-muted">Routing you to your authorized CampusOne portal...</div>
    </main>
  );
}
