import Link from 'next/link';

export default function OfflineCampusPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-6 text-center">
      <div className="max-w-md rounded-lg border border-border bg-surface p-8">
        <h1 className="text-lg font-semibold text-text">Not on Campus Network / Offline</h1>
        <p className="mt-2 text-sm text-muted">
          CampusOne runs strictly on Prathyusha Engineering College Wi-Fi / LAN servers. Connect to campus Wi-Fi and retry.
        </p>
        <Link href="/" className="mt-4 inline-block rounded bg-primary px-4 py-2 text-xs font-medium text-white">
          Retry Connection
        </Link>
      </div>
    </main>
  );
}
