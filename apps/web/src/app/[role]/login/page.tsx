'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LegacyRoleLoginRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/login');
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg text-text">
      <div className="text-sm text-muted">Opening CampusOne sign-in...</div>
    </main>
  );
}
