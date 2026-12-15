import Link from 'next/link';

export default function ForbiddenPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-6 text-center">
      <div className="max-w-md rounded-lg border border-border bg-surface p-8">
        <div className="text-3xl font-bold text-danger">403</div>
        <h1 className="mt-2 text-lg font-semibold text-text">Access Denied</h1>
        <p className="mt-1 text-sm text-muted">Your active role does not have permission to view this resource.</p>
        <Link href="/dashboard" className="mt-4 inline-block rounded bg-primary px-4 py-2 text-xs font-medium text-white">
          Return to Dashboard
        </Link>
      </div>
    </main>
  );
}
