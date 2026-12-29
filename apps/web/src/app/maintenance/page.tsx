export default function MaintenancePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-6 text-center">
      <div className="max-w-md rounded-lg border border-border bg-surface p-8">
        <h1 className="text-lg font-semibold text-text">Scheduled Campus Maintenance</h1>
        <p className="mt-2 text-sm text-muted">Campusone is applying an offline database backup or update. Please check back shortly.</p>
      </div>
    </main>
  );
}
