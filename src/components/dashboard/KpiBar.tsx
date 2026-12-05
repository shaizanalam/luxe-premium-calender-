"use client";

import type { Task } from "@/lib/types";
import { isTaskOverdue } from "@/lib/date";

export type KpiFilter =
  | "all"
  | "open_today"
  | "done_today"
  | "overdue";

export function KpiBar({
  tasks,
  todayIST,
  activeFilter,
  onSelectFilter,
}: {
  tasks: Task[];
  todayIST: string;
  activeFilter?: KpiFilter;
  onSelectFilter?: (filter: KpiFilter) => void;
}) {
  const todayTasks = tasks.filter((t) => t.task_date === todayIST);
  const dueTodayTotal = todayTasks.length;
  const doneTodayCount = todayTasks.filter((t) => t.status === "Done").length;
  const openTodayCount = dueTodayTotal - doneTodayCount;
  const overdueCount = tasks.filter((t) => isTaskOverdue(t, todayIST)).length;

  const toggle = (target: KpiFilter) => {
    onSelectFilter?.(activeFilter === target ? "all" : target);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-x-5 sm:gap-y-1.5 text-[13px] sm:text-sm tabular-nums text-[var(--text-muted)] pb-3 border-b border-[var(--line)]">
      <button
        type="button"
        onClick={() => toggle("open_today")}
        className={`min-h-[38px] sm:min-h-0 px-3 sm:px-0 py-1.5 sm:py-0.5 rounded-full sm:rounded-[6px] border sm:border-0 transition-colors active:scale-[0.98] ${activeFilter === "open_today"
          ? "bg-[var(--surface-2)] sm:bg-transparent border-[var(--accent)] text-[var(--text)] font-semibold sm:underline sm:underline-offset-4 sm:decoration-[var(--accent)]"
          : "bg-[var(--surface)] sm:bg-transparent border-[var(--border-hairline)] hover:text-[var(--text)]"
          }`}
      >
        <span className="font-semibold text-[var(--text)]">
          {openTodayCount} open today
        </span>{" "}
        <span className="text-[var(--text-secondary)]">
          ({dueTodayTotal} scheduled)
        </span>
      </button>

      <button
        type="button"
        onClick={() => toggle("done_today")}
        className={`min-h-[38px] sm:min-h-0 px-3 sm:px-0 py-1.5 sm:py-0.5 rounded-full sm:rounded-[6px] border sm:border-0 transition-colors active:scale-[0.98] ${activeFilter === "done_today"
          ? "bg-[var(--status-ok-soft)] sm:bg-transparent border-[var(--status-ok)] text-[var(--status-ok)] font-semibold sm:underline sm:underline-offset-4 sm:decoration-[var(--status-ok)]"
          : "bg-[var(--surface)] sm:bg-transparent border-[var(--border-hairline)] hover:text-[var(--text)]"
          }`}
      >
        <span
          className={
            doneTodayCount > 0
              ? "text-[var(--status-ok)] font-semibold"
              : "text-[var(--text-muted)]"
          }
        >
          {doneTodayCount} done
        </span>
      </button>

      <button
        type="button"
        onClick={() => toggle("overdue")}
        className={`min-h-[38px] sm:min-h-0 px-3 sm:px-0 py-1.5 sm:py-0.5 rounded-full sm:rounded-[6px] border sm:border-0 transition-colors active:scale-[0.98] ${activeFilter === "overdue"
          ? "bg-[var(--danger-soft)] sm:bg-transparent border-[var(--overdue)] text-[var(--overdue)] font-semibold sm:underline sm:underline-offset-4 sm:decoration-[var(--overdue)]"
          : "bg-[var(--surface)] sm:bg-transparent border-[var(--border-hairline)] hover:text-[var(--text)]"
          }`}
      >
        <span
          className={
            overdueCount > 0
              ? "text-[var(--overdue)] font-semibold"
              : "text-[var(--text-muted)]"
          }
        >
          {overdueCount} overdue
        </span>
      </button>
    </div>
  );
}
