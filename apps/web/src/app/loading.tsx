export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[65vh] items-center justify-center bg-bg"
    >
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary text-2xl font-bold text-white">
          C
        </div>
        <p className="mt-4 text-lg font-semibold text-text">Campusone</p>
        <p className="mt-1 text-sm text-muted">Opening your workspace…</p>
        <div aria-hidden="true" className="mx-auto mt-4 h-1 w-36 overflow-hidden rounded-full bg-border">
          <div className="h-full w-2/3 rounded-full bg-primary motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  );
}
