"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { addDays, diffDays, isTaskOverdue } from "@/lib/date";
import { DEPARTMENTS, type Department } from "@/lib/types";
import { Segmented } from "@/components/ui/Controls";
import {
  StatusMixChart,
  VelocityChart,
} from "@/components/analytics/OperationsCharts";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import {
  Activity,
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Sparkles,
  TrendingUp,
} from "lucide-react";

const CorbelDashboard = dynamic(
  () => import("@/components/ui/corbel-sales-dashboard"),
  {
    ssr: false,
    loading: () => (
      <div className="atelier-panel rounded-[20px] p-10 text-center text-xs text-[var(--text-secondary)]">
        Loading Corbel sales analytics...
      </div>
    ),
  }
);

const InsightsDashboard = dynamic(
  () =>
    import("@/components/ui/liquid-glass-dashboard-v2").then(
      (mod) => mod.InsightsDashboard
    ),
  {
    ssr: false,
    loading: () => (
      <div className="atelier-panel rounded-[20px] p-10 text-center text-xs text-[var(--text-secondary)]">
        Loading Liquid Glass insights...
      </div>
    ),
  }
);

type AnalyticsTab = "operations" | "corbel" | "insights";

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AnalyticsWorkspace() {
  const { data, tasks, members, festivals } = useWorkspace();
  const [tab, setTab] = useState<AnalyticsTab>("operations");
  const todayIST = data.todayIST;

  const darkMode = useSyncExternalStore(
    (cb) => {
      window.addEventListener("luxe-theme-change", cb);
      return () => window.removeEventListener("luxe-theme-change", cb);
    },
    () => {
      const saved = localStorage.getItem("luxe-theme");
      return saved ? saved === "dark" : true;
    },
    () => true
  );

  const overview = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === "Done").length;
    const inProgress = tasks.filter((t) => t.status === "In Progress").length;
    const overdue = tasks.filter((t) => isTaskOverdue(t, todayIST)).length;
    const todayOpen = tasks.filter(
      (t) => t.task_date === todayIST && t.status !== "Done"
    ).length;
    const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;
    const upcomingEnd = addDays(todayIST, 7);
    const upcoming7 = tasks.filter(
      (t) => t.task_date >= todayIST && t.task_date <= upcomingEnd
    ).length;
    const activeFestivals = festivals.filter(
      (f) => diffDays(todayIST, f.festival_date) >= 0
    ).length;

    return {
      total,
      done,
      inProgress,
      overdue,
      todayOpen,
      completionPct,
      upcoming7,
      activeFestivals,
    };
  }, [festivals, tasks, todayIST]);

  const deptBreakdown = useMemo(() => {
    const stats = new Map<
      Department,
      { total: number; done: number; overdue: number }
    >();
    for (const dept of DEPARTMENTS) {
      stats.set(dept, { total: 0, done: 0, overdue: 0 });
    }
    for (const task of tasks) {
      const row = stats.get(task.department) ?? {
        total: 0,
        done: 0,
        overdue: 0,
      };
      row.total += 1;
      if (task.status === "Done") row.done += 1;
      if (isTaskOverdue(task, todayIST)) row.overdue += 1;
      stats.set(task.department, row);
    }
    return Array.from(stats.entries())
      .map(([department, counts]) => ({
        department,
        ...counts,
        pct:
          counts.total > 0
            ? Math.round((counts.done / counts.total) * 100)
            : 0,
      }))
      .filter((row) => row.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [tasks, todayIST]);

  const teamBreakdown = useMemo(() => {
    return members
      .filter((m) => m.active)
      .map((member) => {
        const assigned = tasks.filter((t) => t.assigned_to === member.id);
        const done = assigned.filter((t) => t.status === "Done").length;
        const overdue = assigned.filter((t) =>
          isTaskOverdue(t, todayIST)
        ).length;
        const open = Math.max(0, assigned.length - done - overdue);
        return {
          member,
          total: assigned.length,
          done,
          open,
          overdue,
          pct:
            assigned.length > 0
              ? Math.round((done / assigned.length) * 100)
              : 0,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [members, tasks, todayIST]);

  const festivalReadiness = useMemo(() => {
    return festivals
      .map((festival) => {
        const linked = tasks.filter((t) => t.related_festival === festival.id);
        const done = linked.filter((t) => t.status === "Done").length;
        const daysLeft = diffDays(todayIST, festival.festival_date);
        const pct =
          linked.length > 0
            ? Math.round((done / linked.length) * 100)
            : festival.prep_status === "Ready"
            ? 100
            : 0;
        return {
          festival,
          linkedTotal: linked.length,
          linkedDone: done,
          daysLeft,
          pct,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [festivals, tasks, todayIST]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium">
            Analytics &amp; Insights
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Live team operations, Corbel store metrics, and multi-channel velocity graphs
          </p>
        </div>

        <Segmented
          tabs
          label="Analytics suite"
          value={tab}
          onChange={setTab}
          items={[
            { id: "operations", label: "Operations" },
            { id: "corbel", label: "Corbel Store" },
            { id: "insights", label: "Liquid Insights" },
          ]}
          className="w-full sm:w-auto"
        />
      </div>

      {tab === "operations" && (
        <div className="space-y-4">
          {/* KPI Grid — 2x2 on mobile, 4x1 on desktop */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="atelier-panel rounded-[16px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Completion rate</span>
                <Icon icon={CheckCircle2} size="sm" />
              </div>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums">
                {overview.completionPct}%
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                {overview.done} of {overview.total} tasks done
              </p>
            </div>

            <div className="atelier-panel rounded-[16px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Due today</span>
                <Icon icon={Activity} size="sm" />
              </div>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums">
                {overview.todayOpen}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                {overview.inProgress} actively in progress
              </p>
            </div>

            <div className="atelier-panel rounded-[16px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>7-day pipeline</span>
                <Icon icon={TrendingUp} size="sm" />
              </div>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums">
                {overview.upcoming7}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                {overview.activeFestivals} active festival launches
              </p>
            </div>

            <div className="atelier-panel rounded-[16px] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Overdue items</span>
                <Icon
                  icon={AlertTriangle}
                  size="sm"
                  className={
                    overview.overdue > 0
                      ? "text-[var(--danger-text)]"
                      : undefined
                  }
                />
              </div>
              <p
                className={`text-2xl sm:text-3xl font-semibold tabular-nums ${
                  overview.overdue > 0 ? "text-[var(--danger-text)]" : ""
                }`}
              >
                {overview.overdue}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {overview.overdue > 0 ? "Needs escalation" : "All schedules clean"}
              </p>
            </div>
          </div>

          {/* Interactive SVG Area + Stacked Column Velocity Graph */}
          <VelocityChart tasks={tasks} todayIST={todayIST} />

          {/* Status Mix Donut */}
          <StatusMixChart tasks={tasks} todayIST={todayIST} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Department Completion Bars */}
            <div className="atelier-panel rounded-[16px] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium">Department Workload</h2>
                <Button
                  as={Link}
                  href="/tasks?view=department"
                  variant="ghost"
                  size="sm"
                  label="Open board"
                />
              </div>

              {deptBreakdown.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                  No tasks scheduled across departments yet
                </p>
              ) : (
                <div className="space-y-3">
                  {deptBreakdown.map((item) => (
                    <div key={item.department} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--text)]">
                          {item.department}
                        </span>
                        <div className="flex items-center gap-2 tabular-nums text-[var(--text-muted)]">
                          {item.overdue > 0 && (
                            <span className="text-[var(--danger-text)] font-medium">
                              {item.overdue} overdue
                            </span>
                          )}
                          <span>
                            {item.done}/{item.total} ({item.pct}%)
                          </span>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Team Utilization (with Distinct Person Avatars) */}
            <div className="atelier-panel rounded-[16px] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium">Team Workload</h2>
                <Button
                  as={Link}
                  href="/tasks?view=person"
                  variant="ghost"
                  size="sm"
                  label="By person"
                />
              </div>

              <div className="space-y-3">
                {teamBreakdown.map(({ member, total, done, open, overdue, pct }) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 p-2.5 rounded-[12px] bg-[var(--surface-2)]/65"
                  >
                    <span className="w-9 h-9 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] text-xs font-semibold flex items-center justify-center shrink-0">
                      {getInitials(member.name)}
                    </span>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-baseline gap-2">
                          <span className="text-xs font-medium truncate">
                            {member.name}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)] truncate">
                            {member.department}
                          </span>
                        </div>
                        <span className="text-[11px] tabular-nums text-[var(--text-muted)] shrink-0">
                          {done}/{total} · {pct}%
                        </span>
                      </div>

                      <div className="h-1.5 rounded-full bg-[var(--line)] overflow-hidden flex">
                        {total > 0 && (
                          <>
                            <div
                              className="h-full bg-[var(--accent)]"
                              style={{ width: `${(done / total) * 100}%` }}
                            />
                            <div
                              className="h-full bg-[var(--text-muted)]/40"
                              style={{ width: `${(open / total) * 100}%` }}
                            />
                            <div
                              className="h-full bg-[var(--danger)]"
                              style={{ width: `${(overdue / total) * 100}%` }}
                            />
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Festival Readiness & Quick Switch to Store / Liquid Dashboards */}
          <div className="atelier-panel rounded-[16px] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon icon={CalendarRange} size="sm" />
                <h2 className="text-sm font-medium">Campaign Readiness</h2>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Icon icon={Sparkles} />}
                  label="Open Corbel Sales"
                  onClick={() => setTab("corbel")}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  label="Open Liquid Insights"
                  onClick={() => setTab("insights")}
                />
              </div>
            </div>

            {festivalReadiness.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">
                No campaigns configured yet
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {festivalReadiness.map(
                  ({ festival, linkedDone, linkedTotal, daysLeft, pct }) => (
                    <Link
                      key={festival.id}
                      href="/festivals"
                      className="rounded-[12px] p-3.5 bg-[var(--surface-2)]/70 hover:bg-[var(--surface-2)] transition-colors flex items-center gap-3"
                    >
                      <svg
                        viewBox="0 0 40 40"
                        className="w-11 h-11 shrink-0 -rotate-90"
                        aria-hidden="true"
                      >
                        <circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke="var(--line)"
                          strokeWidth="3.5"
                        />
                        <circle
                          cx="20"
                          cy="20"
                          r="16"
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeDasharray={`${Math.round((pct / 100) * 100.5)} 101`}
                        />
                      </svg>
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">
                          {festival.festival_name}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
                          {pct}% ({linkedDone}/{linkedTotal} tasks) ·{" "}
                          {daysLeft >= 0
                            ? `${daysLeft}d left`
                            : `${Math.abs(daysLeft)}d ago`}
                        </p>
                      </div>
                    </Link>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "corbel" && (
        <CorbelDashboard
          embedded
          palette="mono"
          theme={darkMode ? "dark" : "light"}
          storeName="Luxe Atelier"
          ownerName={data.currentMember?.name ?? "Luxe Team"}
        />
      )}

      {tab === "insights" && (
        <InsightsDashboard
          embedded
          monochrome
          theme={darkMode ? "dark" : "light"}
          brand="Luxe Atelier"
          backgroundImage=""
          backgroundCredit={null}
          showFrostControl={false}
        />
      )}
    </div>
  );
}
