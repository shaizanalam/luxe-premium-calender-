export default function RootLoading() {
  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg)] text-[var(--text-muted)] text-xs">
      <div className="flex items-center gap-2.5">
        <span className="w-2 h-2 rounded-full bg-[var(--text)] animate-pulse" />
        <span>Loading Luxe Calendar</span>
      </div>
    </div>
  );
}
