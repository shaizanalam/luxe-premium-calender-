"use client";

import Link from "next/link";
import { addDays, formatShortDate, isTaskOverdue } from "@/lib/date";
import type { Task } from "@/lib/types";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { Icon } from "@astryxdesign/core/Icon";
import { ArrowUpRight, BarChart3 } from "lucide-react";

export function OperationsPulse({
  tasks,
  todayIST,
}: {
  tasks: Task[];
  todayIST: string;
}) {
  const todayTasks = tasks.filter((t) => t.task_date === todayIST);
  const doneToday = todayTasks.filter((t) => t.status === "Done").length;
  const pct =
    todayTasks.length > 0
      ? Math.round((doneToday / todayTasks.length) * 100)
      : 0;

  const days = [-2, -1, 0, 1, 2, 3, 4].map((offset) => {
    const dateStr = addDays(todayIST, offset);
    const items = tasks.filter((t) => t.task_date === dateStr);
    const done = items.filter((t) => t.status === "Done").length;
    const overdue = items.filter((t) => isTaskOverdue(t, todayIST)).length;
    return {
      dateStr,
      total: items.length,
      done,
      overdue,
      isToday: offset === 0,
      short: formatShortDate(dateStr),
    };
  });

  const maxTotal = Math.max(1, ...days.map((d) => d.total));

  return (
    <Link href="/analytics" className="block active:scale-[0.995] transition-transform">
      <LiquidGlass
        radius={16}
        bevelDepth={12}
        scale={28}
        aberration={2}
        frost={0.55}
        tint={0.05}
        className="border border-[var(--border-strong)] shadow-[var(--shadow-card)] hover:border-[var(--accent)]/40 transition-colors"
        style={{ backgroundColor: "var(--glass)" }}
        contentClassName="px-4 py-3 flex items-center justify-between gap-4"
      >
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 36 36"
            className="w-10 h-10 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke="var(--line)"
              strokeWidth="3"
            />
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${Math.round((pct / 100) * 88)} 88`}
            />
          </svg>
          <span className="absolute text-[10px] font-semibold tabular-nums">
            {pct}%
          </span>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 type-meta font-semibold text-[var(--text)]">
            <Icon icon={BarChart3} size="sm" />
            <span className="truncate">Operations Analytics</span>
          </div>
          <p className="type-micro text-[var(--text-muted)] tabular-nums truncate mt-0.5">
            {doneToday}/{todayTasks.length} today · 7-day velocity &amp; readiness
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div
          className="hidden min-[360px]:flex items-end gap-1 h-8"
          aria-hidden="true"
        >
          {days.map((d) => {
            const heightPct = Math.max(
              14,
              Math.round((d.total / maxTotal) * 100)
            );
            return (
              <span
                key={d.dateStr}
                title={`${d.short}: ${d.total} tasks`}
                className={`w-2 rounded-[2px] transition-all ${
                  d.overdue > 0
                    ? "bg-[var(--danger)]"
                    : d.isToday
                    ? "bg-[var(--accent)]"
                    : "bg-[var(--text-muted)]/35"
                }`}
                style={{ height: d.total === 0 ? "3px" : `${heightPct}%` }}
              />
            );
          })}
        </div>
        <span className="w-7 h-7 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--text)]">
          <Icon icon={ArrowUpRight} size="sm" />
        </span>
      </div>
      </LiquidGlass>
    </Link>
  );
}
