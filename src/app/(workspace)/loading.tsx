export default function WorkspaceLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-label="Loading workspace">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-[6px] bg-[var(--surface-2)]" />
          <div className="h-3.5 w-64 rounded-[6px] bg-[var(--surface-2)]" />
        </div>
        <div className="h-8 w-40 rounded-[6px] bg-[var(--surface-2)]" />
      </div>
      <div className="atelier-panel rounded-[10px] overflow-hidden divide-y divide-[var(--line)]">
        <div className="h-10 bg-[var(--surface-2)]" />
        <div className="h-14 bg-[var(--surface)]" />
        <div className="h-14 bg-[var(--surface)]" />
        <div className="h-14 bg-[var(--surface)]" />
      </div>
    </div>
  );
}
