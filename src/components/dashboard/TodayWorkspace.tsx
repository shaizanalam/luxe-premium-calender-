"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { canManageWorkspace, canUpdateTaskStatus } from "@/lib/permissions";
import { diffDays, formatShortDate, isTaskOverdue } from "@/lib/date";
import { KpiBar, type KpiFilter } from "@/components/dashboard/KpiBar";
import { DepartmentChip, PriorityBadge } from "@/components/ui/Badges";
import { CustomSelect, Segmented, StatusControl } from "@/components/ui/Controls";
import {
  DEPARTMENTS,
  type Task,
  type TeamMember,
} from "@/lib/types";
import { CalendarClock, CalendarRange, Lock, Plus } from "lucide-react";

export function TodayWorkspace() {
  const {
    data,
    tasks,
    members,
    festivals,
    searchQuery,
    setSelectedTaskId,
    openCreateTaskModal,
    updateTaskStatus,
  } = useWorkspace();

  const [kpiFilter, setKpiFilter] = useState<KpiFilter>("all");
  const [onlyMine, setOnlyMine] = useState(false);
  const [deptFilter, setDeptFilter] = useState("ALL");

  const currentMember = data.currentMember;
  const isLeader = canManageWorkspace(currentMember);
  const todayIST = data.todayIST;

  const activeFestivalAlerts = useMemo(() => {
    return festivals
      .filter((f) => f.prep_status !== "Ready")
      .map((f) => ({
        festival: f,
        daysToPrep: diffDays(todayIST, f.prep_start_date),
        daysToEvent: diffDays(todayIST, f.festival_date),
      }))
      .filter((item) => item.daysToEvent >= 0 && item.daysToPrep <= 3);
  }, [festivals, todayIST]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (onlyMine && currentMember && t.assigned_to !== currentMember.id) {
        return false;
      }
      if (deptFilter !== "ALL" && t.department !== deptFilter) {
        return false;
      }
      if (q) {
        const assigneeName =
          members.find((m) => m.id === t.assigned_to)?.name ?? "";
        const hay = `${t.task_name} ${t.department} ${assigneeName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (kpiFilter === "open_today") {
        return t.task_date === todayIST && t.status !== "Done";
      }
      if (kpiFilter === "done_today") {
        return t.task_date === todayIST && t.status === "Done";
      }
      if (kpiFilter === "overdue") return isTaskOverdue(t, todayIST);

      return t.task_date === todayIST;
    });
  }, [
    currentMember,
    deptFilter,
    kpiFilter,
    members,
    onlyMine,
    searchQuery,
    tasks,
    todayIST,
  ]);

  const groupedByPerson = useMemo(() => {
    const groups = new Map<
      string,
      { member: TeamMember | null; tasks: Task[] }
    >();

    for (const task of filteredTasks) {
      const key = task.assigned_to ?? "unassigned";
      const existing = groups.get(key);
      if (existing) {
        existing.tasks.push(task);
      } else {
        const m = task.assigned_to
          ? members.find((mem) => mem.id === task.assigned_to) ?? null
          : null;
        groups.set(key, { member: m, tasks: [task] });
      }
    }

    const list = Array.from(groups.values());
    list.sort((a, b) => {
      if (a.member?.id === currentMember?.id) return -1;
      if (b.member?.id === currentMember?.id) return 1;
      if (!a.member) return 1;
      if (!b.member) return -1;
      return a.member.name.localeCompare(b.member.name);
    });
    return list;
  }, [currentMember?.id, filteredTasks, members]);

  const filterTitle =
    kpiFilter === "open_today"
      ? "Open today"
      : kpiFilter === "done_today"
      ? "Completed today"
      : kpiFilter === "overdue"
      ? "Overdue tasks"
      : "Today's tasks";

  const deptOptions = useMemo(
    () => [
      { value: "ALL", label: "All departments" },
      ...DEPARTMENTS.map((dept) => ({ value: dept, label: dept })),
    ],
    []
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium">
            {filterTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            items={[
              { id: "everyone", label: "Everyone" },
              { id: "mine", label: "My tasks" },
            ]}
            value={onlyMine ? "mine" : "everyone"}
            onChange={(val) => setOnlyMine(val === "mine")}
            label="Task visibility"
            className="w-full sm:w-auto"
          />

          <CustomSelect
            aria-label="Filter by department"
            value={deptFilter}
            onChange={setDeptFilter}
            options={deptOptions}
            className="min-w-[150px]"
          />

          <Link
            href="/tasks"
            className="inline-flex items-center justify-center px-3 py-1.5 rounded-[6px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-colors min-h-[38px] sm:min-h-[32px]"
          >
            All views
          </Link>
        </div>
      </div>

      <KpiBar
        tasks={tasks}
        todayIST={todayIST}
        activeFilter={kpiFilter}
        onSelectFilter={setKpiFilter}
      />

      {activeFestivalAlerts.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pl-3 border-l-2 border-l-[var(--accent)] py-1 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarRange
              className="w-3.5 h-3.5 text-[var(--accent)] shrink-0"
              strokeWidth={1.5}
            />
            <p className="text-[var(--text-secondary)] truncate">
              <span className="font-medium text-[var(--text-primary)]">
                Campaign prep open:
              </span>{" "}
              {activeFestivalAlerts
                .map(({ festival, daysToPrep }) =>
                  daysToPrep <= 0
                    ? `${festival.festival_name} (active)`
                    : `${festival.festival_name} (starts in ${daysToPrep} days)`
                )
                .join(", ")}
            </p>
          </div>
          <Link
            href="/festivals"
            className="text-xs font-medium text-[var(--accent)] hover:underline shrink-0"
          >
            Open timeline
          </Link>
        </div>
      )}

      {groupedByPerson.length === 0 ? (
        <div className="atelier-panel rounded-[10px] p-10 text-center space-y-3">
          <CalendarClock
            className="w-7 h-7 text-[var(--text-muted)] mx-auto"
            strokeWidth={1.5}
          />
          <h2 className="text-sm font-medium">No tasks match this view</h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            {onlyMine
              ? "You have no scheduled tasks in this filter"
              : kpiFilter === "all"
              ? "Nothing is scheduled for today yet"
              : "No tasks match this selection"}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {(onlyMine || deptFilter !== "ALL" || kpiFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setOnlyMine(false);
                  setDeptFilter("ALL");
                  setKpiFilter("all");
                }}
                className="px-3.5 py-2 rounded-[6px] text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
              >
                Reset filters
              </button>
            )}
            <Link
              href="/tasks?view=upcoming"
              className="px-3.5 py-2 rounded-[6px] text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
            >
              View upcoming 7 days
            </Link>
          </div>
        </div>
      ) : (
        /* Single unified list grouped by person — separated by tone */
        <div className="atelier-panel rounded-[10px] overflow-visible">
          {groupedByPerson.map(({ member, tasks: personTasks }, groupIdx) => {
            const isSelf = member?.id === currentMember?.id;
            const doneCount = personTasks.filter(
              (t) => t.status === "Done"
            ).length;

            return (
              <div key={member?.id ?? "unassigned"}>
                {/* Person Group Header (--surface-2: lifted on dark, pressed on light) */}
                <div
                  className={`px-4 py-2.5 bg-[var(--surface-2)] flex items-center justify-between gap-3 ${
                    groupIdx === 0 ? "rounded-t-[10px]" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
                    <h2 className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {member ? member.name : "Unassigned"}
                    </h2>
                    {member && (
                      <span className="text-xs text-[var(--text-muted)]">
                        {member.department}
                      </span>
                    )}
                    {isSelf && (
                      <span className="text-[11px] font-medium text-[var(--accent)]">
                        You
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-xs tabular-nums text-[var(--text-muted)]">
                      {doneCount}/{personTasks.length} done
                    </span>
                    {isLeader && member && (
                      <button
                        type="button"
                        onClick={() => openCreateTaskModal(todayIST, member.id)}
                        className="p-1 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                        title={`Assign task to ${member.name}`}
                        aria-label={`Assign task to ${member.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Person Task Rows */}
                <div className="divide-y divide-[var(--border-hairline)]">
                  {personTasks.map((task) => {
                    const editable = canUpdateTaskStatus(currentMember, task);
                    const overdue = isTaskOverdue(task, todayIST);
                    const linkedFest = task.related_festival
                      ? festivals.find((f) => f.id === task.related_festival)
                      : null;

                    return (
                      <div
                        key={task.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[var(--bg-hover)]/40 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="text-left flex-1 min-w-0 space-y-1"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm leading-snug ${
                                task.status === "Done"
                                  ? "line-through text-[var(--text-muted)]"
                                  : "text-[var(--text-primary)] font-medium"
                              }`}
                            >
                              {task.task_name}
                            </span>
                            {overdue && (
                              <span className="text-xs font-medium text-[var(--danger-text)]">
                                Overdue
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            <PriorityBadge priority={task.priority} />
                            <DepartmentChip department={task.department} />
                            {(task.deadline || overdue) && (
                              <span
                                className={`tabular-nums ${
                                  overdue
                                    ? "text-[var(--danger-text)] font-medium"
                                    : "text-[var(--text-muted)]"
                                }`}
                              >
                                Due{" "}
                                {formatShortDate(task.deadline ?? task.task_date)}
                              </span>
                            )}
                            {linkedFest && (
                              <span className="text-[var(--text-muted)]">
                                {linkedFest.festival_name}
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center justify-end gap-2 shrink-0">
                          {!editable && (
                            <span
                              className="text-[var(--text-muted)] p-1"
                              title="Only the assigned owner or a manager can update status"
                            >
                              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </span>
                          )}
                          <StatusControl
                            status={task.status}
                            disabled={!editable}
                            taskName={task.task_name}
                            onChange={(next) => updateTaskStatus(task.id, next)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
