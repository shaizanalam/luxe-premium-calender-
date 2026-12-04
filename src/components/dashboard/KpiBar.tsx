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
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm tabular-nums text-[var(--text-muted)] pb-3 border-b border-[var(--line)]">
      <button
        type="button"
        onClick={() => toggle("open_today")}
        className={`rounded-[6px] py-0.5 transition-colors ${
          activeFilter === "open_today"
            ? "text-[var(--text)] font-medium underline underline-offset-4 decoration-[var(--accent)]"
            : "hover:text-[var(--text)]"
        }`}
      >
        <span className="font-medium text-[var(--text)]">
          {openTodayCount} open today
        </span>{" "}
        <span className="text-[var(--text-muted)]">
          ({dueTodayTotal} scheduled)
        </span>
      </button>

      <button
        type="button"
        onClick={() => toggle("done_today")}
        className={`rounded-[6px] py-0.5 transition-colors ${
          activeFilter === "done_today"
            ? "text-[var(--status-ok)] font-medium underline underline-offset-4 decoration-[var(--status-ok)]"
            : "hover:text-[var(--text)]"
        }`}
      >
        <span
          className={
            doneTodayCount > 0
              ? "text-[var(--status-ok)] font-medium"
              : "text-[var(--text-muted)]"
          }
        >
          {doneTodayCount} done
        </span>
      </button>

      <button
        type="button"
        onClick={() => toggle("overdue")}
        className={`rounded-[6px] py-0.5 transition-colors ${
          activeFilter === "overdue"
            ? "text-[var(--overdue)] font-medium underline underline-offset-4 decoration-[var(--overdue)]"
            : "hover:text-[var(--text)]"
        }`}
      >
        <span
          className={
            overdueCount > 0
              ? "text-[var(--overdue)] font-medium"
              : "text-[var(--text-muted)]"
          }
        >
          {overdueCount} overdue
        </span>
      </button>
    </div>
  );
}
