"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { canManageWorkspace, canUpdateTaskStatus } from "@/lib/permissions";
import {
  formatReadableDate,
  formatShortDate,
  getMonthGridDays,
  getScheduleGroup,
  isTaskOverdue,
  isTaskUpcoming7Days,
  type ScheduleGroupKey,
} from "@/lib/date";
import {
  DEPARTMENTS,
  TASK_PRIORITIES,
  type Task,
  type WorkspaceView,
} from "@/lib/types";
import {
  DepartmentChip,
  PriorityBadge,
  StatusBadge,
} from "@/components/ui/Badges";
import { CustomSelect, StatusControl } from "@/components/ui/Controls";
import {
  AlertTriangle,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Layers,
  Lock,
  Plus,
  Users,
} from "lucide-react";

const VIEW_TABS: Array<{
  id: WorkspaceView;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: "upcoming", label: "Upcoming", icon: Clock },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "person", label: "By person", icon: Users },
  { id: "department", label: "By department", icon: Layers },
  { id: "in_progress", label: "In progress", icon: Columns3 },
  { id: "completed", label: "Completed", icon: CheckCircle2 },
  { id: "overdue", label: "Overdue", icon: AlertTriangle },
];

const GROUP_ORDER: ScheduleGroupKey[] = [
  "Overdue",
  "Today",
  "Tomorrow",
  "This week",
  "Later",
  "Earlier",
];

export function TasksWorkspace() {
  const searchParams = useSearchParams();
  const router = useRouter();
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

  const todayIST = data.todayIST;
  const currentMember = data.currentMember;
  const isLeader = canManageWorkspace(currentMember);

  const paramView = searchParams.get("view") as WorkspaceView | null;
  const view: WorkspaceView =
    paramView && VIEW_TABS.some((v) => v.id === paramView)
      ? paramView
      : "upcoming";

  const [deptFilter, setDeptFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [personFilter, setPersonFilter] = useState("ALL");
  const [festivalFilter, setFestivalFilter] = useState("ALL");

  const [calYear, calMonth] = useMemo(() => {
    const [y, m] = todayIST.split("-").map(Number);
    return [y, m - 1];
  }, [todayIST]);
  const [cursorYear, setCursorYear] = useState(calYear);
  const [cursorMonth, setCursorMonth] = useState(calMonth);
  const [selectedCalDate, setSelectedCalDate] = useState(todayIST);

  const selectView = (nextView: WorkspaceView) => {
    router.replace(`/tasks?view=${nextView}`, { scroll: false });
  };

  const baseFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (deptFilter !== "ALL" && t.department !== deptFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter)
        return false;
      if (
        personFilter !== "ALL" &&
        (t.assigned_to ?? "UNASSIGNED") !== personFilter
      )
        return false;
      if (festivalFilter !== "ALL" && t.related_festival !== festivalFilter)
        return false;
      if (q) {
        const assigneeName =
          members.find((m) => m.id === t.assigned_to)?.name ?? "";
        const hay = `${t.task_name} ${t.department} ${assigneeName} ${
          t.description ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    deptFilter,
    festivalFilter,
    members,
    personFilter,
    priorityFilter,
    searchQuery,
    tasks,
  ]);

  const viewCounts = useMemo<Record<WorkspaceView, number>>(
    () => ({
      today: baseFiltered.filter((t) => t.task_date === todayIST).length,
      upcoming: baseFiltered.filter((t) => isTaskUpcoming7Days(t, todayIST))
        .length,
      calendar: baseFiltered.length,
      person: baseFiltered.length,
      department: baseFiltered.length,
      in_progress: baseFiltered.filter((t) => t.status === "In Progress")
        .length,
      completed: baseFiltered.filter((t) => t.status === "Done").length,
      overdue: baseFiltered.filter((t) => isTaskOverdue(t, todayIST)).length,
    }),
    [baseFiltered, todayIST]
  );

  const hasActiveFilters =
    deptFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    personFilter !== "ALL" ||
    festivalFilter !== "ALL";

  const viewTasks = useMemo(() => {
    if (view === "upcoming") {
      return baseFiltered.filter((t) => isTaskUpcoming7Days(t, todayIST));
    }
    if (view === "in_progress") {
      return baseFiltered.filter((t) => t.status === "In Progress");
    }
    if (view === "completed") {
      return baseFiltered.filter((t) => t.status === "Done");
    }
    if (view === "overdue") {
      return baseFiltered.filter((t) => isTaskOverdue(t, todayIST));
    }
    return baseFiltered;
  }, [baseFiltered, todayIST, view]);

  const groupedViewTasks = useMemo(() => {
    const bucket = new Map<ScheduleGroupKey, Task[]>();
    const isCompletedView = view === "completed";
    for (const task of viewTasks) {
      const refDate = isCompletedView
        ? task.completed_on ?? task.task_date
        : task.deadline ?? task.task_date;
      const key = getScheduleGroup(refDate, todayIST, !isCompletedView);
      const list = bucket.get(key) ?? [];
      list.push(task);
      bucket.set(key, list);
    }

    return GROUP_ORDER.filter((key) => bucket.has(key)).map((key) => ({
      group: key,
      tasks: bucket.get(key) ?? [],
    }));
  }, [todayIST, view, viewTasks]);

  const monthLabel = useMemo(() => {
    const d = new Date(Date.UTC(cursorYear, cursorMonth, 1));
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }).format(d);
  }, [cursorMonth, cursorYear]);

  const monthGrid = useMemo(
    () => getMonthGridDays(cursorYear, cursorMonth),
    [cursorMonth, cursorYear]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(cursorYear, cursorMonth + delta, 1));
    setCursorYear(next.getUTCFullYear());
    setCursorMonth(next.getUTCMonth());
  };

  const deptOptions = useMemo(
    () => [
      { value: "ALL", label: "All departments" },
      ...DEPARTMENTS.map((d) => ({ value: d, label: d })),
    ],
    []
  );

  const priorityOptions = useMemo(
    () => [
      { value: "ALL", label: "All priorities" },
      ...TASK_PRIORITIES.map((p) => ({ value: p, label: p })),
    ],
    []
  );

  const personOptions = useMemo(
    () => [
      { value: "ALL", label: "All people" },
      ...members
        .filter((m) => m.active)
        .map((m) => ({ value: m.id, label: m.name })),
      { value: "UNASSIGNED", label: "Unassigned" },
    ],
    [members]
  );

  const festivalOptions = useMemo(
    () => [
      { value: "ALL", label: "All campaigns" },
      ...festivals.map((f) => ({ value: f.id, label: f.festival_name })),
    ],
    [festivals]
  );

  const renderTaskCardCompact = (task: Task) => {
    const assignee = members.find((m) => m.id === task.assigned_to);
    const editable = canUpdateTaskStatus(currentMember, task);
    const overdue = isTaskOverdue(task, todayIST);

    return (
      <div
        key={task.id}
        className="atelier-panel rounded-[10px] p-3 space-y-2.5 hover:border-[var(--border-strong)] transition-colors"
      >
        <button
          type="button"
          onClick={() => setSelectedTaskId(task.id)}
          className="text-left w-full space-y-1.5"
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className={`text-xs font-medium leading-snug ${
                task.status === "Done"
                  ? "line-through text-[var(--text-muted)]"
                  : "text-[var(--text-primary)]"
              }`}
            >
              {task.task_name}
            </span>
            {!editable && (
              <Lock
                className="w-3 h-3 text-[var(--text-muted)] shrink-0 mt-0.5"
                strokeWidth={1.5}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <PriorityBadge priority={task.priority} />
            <span
              className={`tabular-nums ${
                overdue
                  ? "text-[var(--danger-text)] font-medium"
                  : "text-[var(--text-muted)]"
              }`}
            >
              {formatShortDate(task.deadline ?? task.task_date)}
            </span>
            {overdue && (
              <span className="text-[11px] font-medium text-[var(--danger-text)]">
                Overdue
              </span>
            )}
          </div>
        </button>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
          <span className="text-[11px] text-[var(--text-secondary)] truncate">
            {assignee?.name ?? "Unassigned"}
          </span>
          <StatusControl
            status={task.status}
            disabled={!editable}
            taskName={task.task_name}
            onChange={(next) => updateTaskStatus(task.id, next)}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-medium">
          All views
        </h1>
      </div>

      {/* View Switcher */}
      <div
        role="tablist"
        aria-label="Task views"
        className="flex md:inline-flex items-center gap-1 p-1 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] shadow-[inset_0_1px_0_var(--glass-rim)] overflow-x-auto max-w-full md:flex-wrap"
      >
        {VIEW_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id;
          const count = viewCounts[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectView(tab.id)}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs whitespace-nowrap transition-colors ${
                active
                  ? "text-[var(--text-primary)] font-medium"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="tasks-view-pill"
                  initial={false}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 rounded-[5px] bg-[var(--bg-surface)] border border-[var(--line)] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.18),inset_0_1px_0_var(--glass-rim)]"
                />
              )}
              <Icon className="relative z-[1] w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="relative z-[1]">{tab.label}</span>
              <span
                className={`relative z-[1] text-[11px] tabular-nums ${
                  tab.id === "overdue" && count > 0
                    ? "text-[var(--danger-text)] font-medium"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Controls (borderless group of styled controls) */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 min-w-[260px]">
          <CustomSelect
            aria-label="Filter by department"
            value={deptFilter}
            onChange={setDeptFilter}
            options={deptOptions}
          />
          <CustomSelect
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={setPriorityFilter}
            options={priorityOptions}
          />
          <CustomSelect
            aria-label="Filter by person"
            value={personFilter}
            onChange={setPersonFilter}
            options={personOptions}
          />
          <CustomSelect
            aria-label="Filter by campaign"
            value={festivalFilter}
            onChange={setFestivalFilter}
            options={festivalOptions}
          />
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setDeptFilter("ALL");
              setPriorityFilter("ALL");
              setPersonFilter("ALL");
              setFestivalFilter("ALL");
            }}
            className="px-3 py-1.5 rounded-[6px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors min-h-[38px] sm:min-h-[32px]"
          >
            Reset
          </button>
        )}
      </div>

      {/* VIEW: ALL CALENDAR */}
      {view === "calendar" && (
        <div className="atelier-panel rounded-[10px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
            <h2 className="text-sm font-medium">{monthLabel}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-2 sm:p-1.5 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCursorYear(calYear);
                  setCursorMonth(calMonth);
                  setSelectedCalDate(todayIST);
                }}
                className="px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-[6px] text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-2 sm:p-1.5 rounded-[6px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Mobile Compact Mini-Calendar + Selected Day Agenda */}
          <div className="md:hidden">
            <div className="grid grid-cols-7 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
              {["M", "T", "W", "T", "F", "S", "S"].map((day, idx) => (
                <div key={idx} className="py-2 text-center">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1 p-2 border-b border-[var(--border-hairline)]">
              {monthGrid.map((dateStr) => {
                const monthNum = Number(dateStr.split("-")[1]) - 1;
                const inCurrentMonth = monthNum === cursorMonth;
                const isToday = dateStr === todayIST;
                const isSelected = dateStr === selectedCalDate;
                const hasTasks = baseFiltered.some(
                  (t) => t.task_date === dateStr
                );
                const hasFestival = festivals.some(
                  (f) =>
                    f.festival_date === dateStr || f.prep_start_date === dateStr
                );

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedCalDate(dateStr)}
                    className={`min-h-[42px] rounded-[6px] flex flex-col items-center justify-center gap-0.5 text-xs tabular-nums transition-colors ${
                      isSelected
                        ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] font-medium"
                        : isToday
                        ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                        : !inCurrentMonth
                        ? "text-[var(--text-muted)] opacity-50"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <span>{Number(dateStr.slice(8))}</span>
                    <span className="flex items-center gap-0.5 h-1">
                      {hasTasks && (
                        <span
                          className={`w-1 h-1 rounded-full ${
                            isSelected ? "bg-[var(--btn-primary-ink)]" : "bg-[var(--status-ok)]"
                          }`}
                        />
                      )}
                      {hasFestival && (
                        <span className="w-1 h-1 rounded-full bg-[var(--accent)]" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium tabular-nums">
                  {formatReadableDate(selectedCalDate)}
                </p>
                {isLeader && (
                  <button
                    type="button"
                    onClick={() => openCreateTaskModal(selectedCalDate)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] text-xs font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)]"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.5} /> Add
                  </button>
                )}
              </div>

              {festivals
                .filter((f) => f.prep_start_date === selectedCalDate)
                .map((f) => (
                  <div
                    key={`m-prep-${f.id}`}
                    className="px-3 py-2 rounded-[6px] text-xs bg-[var(--accent-soft)] text-[var(--accent)]"
                  >
                    Prep starts: <span className="font-medium">{f.festival_name}</span>
                  </div>
                ))}
              {festivals
                .filter((f) => f.festival_date === selectedCalDate)
                .map((f) => (
                  <div
                    key={`m-fest-${f.id}`}
                    className="px-3 py-2 rounded-[6px] text-xs font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] flex items-center gap-1.5"
                  >
                    <CalendarRange className="w-3.5 h-3.5 opacity-80" strokeWidth={1.5} />
                    {f.festival_name}
                  </div>
                ))}

              {(() => {
                const dayTasks = baseFiltered.filter(
                  (t) => t.task_date === selectedCalDate
                );
                if (dayTasks.length === 0) {
                  return (
                    <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                      No tasks scheduled for this date
                    </p>
                  );
                }
                return (
                  <div className="space-y-2">
                    {dayTasks.map(renderTaskCardCompact)}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Desktop 7-Column Calendar Grid */}
          <div className="hidden md:block">
            <div className="grid grid-cols-7 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--text-secondary)]">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <div key={day} className="px-2 py-2 text-center">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 auto-rows-fr">
              {monthGrid.map((dateStr) => {
                const monthNum = Number(dateStr.split("-")[1]) - 1;
                const inCurrentMonth = monthNum === cursorMonth;
                const isToday = dateStr === todayIST;
                const dayTasks = baseFiltered.filter(
                  (t) => t.task_date === dateStr
                );
                const dayFestivals = festivals.filter(
                  (f) => f.festival_date === dateStr
                );
                const dayPrepStarts = festivals.filter(
                  (f) => f.prep_start_date === dateStr
                );

                return (
                  <div
                    key={dateStr}
                    className={`min-h-[112px] p-1.5 border-b border-r border-[var(--border-hairline)] flex flex-col gap-1 ${
                      !inCurrentMonth ? "bg-[var(--bg-subtle)]/35 opacity-55" : ""
                    } ${isToday ? "bg-[var(--accent-soft)]/50" : ""}`}
                  >
                    <div className="flex items-center justify-between px-1">
                      <span
                        className={`text-[11px] tabular-nums ${
                          isToday
                            ? "px-1.5 py-0.5 rounded-[4px] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] font-medium"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {Number(dateStr.slice(8))}
                      </span>
                      {isLeader && (
                        <button
                          type="button"
                          onClick={() => openCreateTaskModal(dateStr)}
                          className="text-[var(--text-muted)] hover:text-[var(--accent)] p-0.5 rounded-[4px]"
                          title={`Add task on ${dateStr}`}
                        >
                          <Plus className="w-3 h-3" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>

                    {dayPrepStarts.map((f) => (
                      <div
                        key={`prep-${f.id}`}
                        className="px-1.5 py-0.5 rounded-[4px] text-[11px] bg-[var(--accent-soft)] text-[var(--accent)] truncate"
                        title={`Prep starts: ${f.festival_name}`}
                      >
                        Prep: {f.festival_name}
                      </div>
                    ))}
                    {dayFestivals.map((f) => (
                      <div
                        key={`fest-${f.id}`}
                        className="px-1.5 py-0.5 rounded-[4px] text-[11px] font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] truncate flex items-center gap-1"
                      >
                        <CalendarRange
                          className="w-3 h-3 opacity-80 shrink-0"
                          strokeWidth={1.5}
                        />
                        <span className="truncate">{f.festival_name}</span>
                      </div>
                    ))}

                    <div className="space-y-1 overflow-y-auto max-h-20">
                      {dayTasks.map((t) => {
                        const itemOverdue = isTaskOverdue(t, todayIST);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSelectedTaskId(t.id)}
                            className={`w-full text-left px-1.5 py-0.5 rounded-[4px] text-[11px] truncate border transition-colors ${
                              t.status === "Done"
                                ? "bg-[var(--status-ok-soft)] border-[var(--status-ok)]/25 text-[var(--status-ok)] line-through"
                                : itemOverdue
                                ? "bg-[var(--danger-soft)] border-[var(--danger)]/30 text-[var(--danger-text)]"
                                : "bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-primary)]"
                            }`}
                          >
                            {t.task_name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW: PERSON KANBAN BOARD */}
      {view === "person" && (
        <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-3 snap-x snap-mandatory sm:snap-none">
          {members
            .filter((m) => m.active)
            .map((m) => {
              const colTasks = baseFiltered.filter(
                (t) => t.assigned_to === m.id
              );
              return (
                <div
                  key={m.id}
                  className="w-[84vw] sm:w-72 shrink-0 snap-center rounded-[10px] bg-[var(--surface)] flex flex-col max-h-[70vh]"
                >
                  <div className="px-3.5 py-2.5 bg-[var(--surface-2)] rounded-t-[10px] flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium">{m.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {m.department}
                      </p>
                    </div>
                    <span className="text-xs tabular-nums text-[var(--text-muted)]">
                      {colTasks.length}
                    </span>
                  </div>
                  <div className="p-2.5 space-y-2.5 overflow-y-auto">
                    {colTasks.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] text-center py-6">
                        No matching tasks
                      </p>
                    ) : (
                      colTasks.map(renderTaskCardCompact)
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* VIEW: DEPARTMENT KANBAN BOARD */}
      {view === "department" && (
        <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-3 snap-x snap-mandatory sm:snap-none">
          {DEPARTMENTS.map((dept) => {
            const colTasks = baseFiltered.filter((t) => t.department === dept);
            return (
              <div
                key={dept}
                className="w-[84vw] sm:w-72 shrink-0 snap-center rounded-[10px] bg-[var(--surface)] flex flex-col max-h-[70vh]"
              >
                <div className="px-3.5 py-2.5 bg-[var(--surface-2)] rounded-t-[10px] flex items-center justify-between">
                  <p className="text-xs font-medium">{dept}</p>
                  <span className="text-xs tabular-nums text-[var(--text-muted)]">
                    {colTasks.length}
                  </span>
                </div>
                <div className="p-2.5 space-y-2.5 overflow-y-auto">
                  {colTasks.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] text-center py-6">
                      Clear
                    </p>
                  ) : (
                    colTasks.map(renderTaskCardCompact)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* LIST/TABLE VIEWS: GROUPED UNDER OVERDUE / TODAY / TOMORROW / THIS WEEK */}
      {(view === "upcoming" ||
        view === "in_progress" ||
        view === "completed" ||
        view === "overdue") && (
        <div className="atelier-panel rounded-[10px]">
          {groupedViewTasks.length === 0 ? (
            <div className="p-10 text-center space-y-1.5">
              <p className="text-sm font-medium">No tasks in this view</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Adjust filters above or switch tabs to see other tasks
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Compact Grouped List */}
              <div className="md:hidden divide-y divide-[var(--border-hairline)]">
                {groupedViewTasks.map(({ group, tasks: groupTasks }, gIdx) => (
                  <div key={`mob-grp-${group}`}>
                    <div
                      className={`px-4 py-2 bg-[var(--surface-2)] flex items-center justify-between text-xs ${
                        gIdx === 0 ? "rounded-t-[10px]" : ""
                      }`}
                    >
                      <span
                        className={`font-medium ${
                          group === "Overdue"
                            ? "text-[var(--danger-text)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {group}
                      </span>
                      <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                        {groupTasks.length}
                      </span>
                    </div>
                    <div className="divide-y divide-[var(--border-hairline)]">
                      {groupTasks.map((task) => {
                        const assignee = members.find(
                          (m) => m.id === task.assigned_to
                        );
                        const editable = canUpdateTaskStatus(currentMember, task);
                        const overdue = isTaskOverdue(task, todayIST);
                        const dueDate =
                          view === "completed"
                            ? task.completed_on ?? task.task_date
                            : task.deadline ?? task.task_date;

                        return (
                          <div key={`mob-${task.id}`} className="p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedTaskId(task.id)}
                                className={`text-left text-sm font-medium leading-snug ${
                                  task.status === "Done"
                                    ? "line-through text-[var(--text-muted)]"
                                    : "text-[var(--text-primary)]"
                                }`}
                              >
                                {task.task_name}
                              </button>
                              {overdue && (
                                <span className="text-xs font-medium text-[var(--danger-text)] shrink-0">
                                  Overdue
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                              <DepartmentChip department={task.department} />
                              <PriorityBadge priority={task.priority} />
                              <span
                                className={`tabular-nums ${
                                  overdue
                                    ? "text-[var(--danger-text)]"
                                    : "text-[var(--text-muted)]"
                                }`}
                              >
                                {formatShortDate(dueDate)}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <span className="text-xs text-[var(--text-secondary)]">
                                {assignee?.name ?? "Unassigned"}
                              </span>
                              {editable ? (
                                <StatusControl
                                  status={task.status}
                                  taskName={task.task_name}
                                  onChange={(next) =>
                                    updateTaskStatus(task.id, next)
                                  }
                                />
                              ) : (
                                <StatusBadge status={task.status} />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Aligned Table Grouped Under Relative Date Headers */}
              <div className="hidden md:block">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                      <th className="px-4 py-2.5 font-medium">Task</th>
                      <th className="px-4 py-2.5 font-medium w-40">Owner</th>
                      <th className="px-4 py-2.5 font-medium w-36">
                        Department
                      </th>
                      <th className="px-4 py-2.5 font-medium w-28">
                        {view === "completed" ? "Completed" : "Due"}
                      </th>
                      <th className="px-4 py-2.5 font-medium w-28">Priority</th>
                      <th className="px-4 py-2.5 font-medium w-36 text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  {groupedViewTasks.map(({ group, tasks: groupTasks }) => (
                    <tbody
                      key={group}
                      className="divide-y divide-[var(--border-hairline)]"
                    >
                      <tr className="bg-[var(--surface-2)]">
                        <td colSpan={6} className="px-4 py-2">
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-xs font-medium ${
                                group === "Overdue"
                                  ? "text-[var(--danger-text)]"
                                  : "text-[var(--text-primary)]"
                              }`}
                            >
                              {group}
                            </span>
                            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                              {groupTasks.length}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {groupTasks.map((task) => {
                        const assignee = members.find(
                          (m) => m.id === task.assigned_to
                        );
                        const editable = canUpdateTaskStatus(
                          currentMember,
                          task
                        );
                        const overdue = isTaskOverdue(task, todayIST);
                        const dueDate =
                          view === "completed"
                            ? task.completed_on ?? task.task_date
                            : task.deadline ?? task.task_date;

                        return (
                          <tr
                            key={task.id}
                            className="hover:bg-[var(--bg-hover)]/40 transition-colors"
                          >
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => setSelectedTaskId(task.id)}
                                className={`text-left text-sm hover:text-[var(--accent)] transition-colors ${
                                  task.status === "Done"
                                    ? "line-through text-[var(--text-muted)]"
                                    : "text-[var(--text-primary)] font-medium"
                                }`}
                              >
                                {task.task_name}
                              </button>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-[var(--text-secondary)]">
                              {assignee?.name ?? "Unassigned"}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <DepartmentChip department={task.department} />
                            </td>
                            <td
                              className={`px-4 py-3 tabular-nums whitespace-nowrap ${
                                overdue
                                  ? "text-[var(--danger-text)] font-medium"
                                  : "text-[var(--text-secondary)]"
                              }`}
                            >
                              {formatShortDate(dueDate)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <PriorityBadge priority={task.priority} />
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-right">
                              {editable ? (
                                <StatusControl
                                  status={task.status}
                                  taskName={task.task_name}
                                  onChange={(next) =>
                                    updateTaskStatus(task.id, next)
                                  }
                                />
                              ) : (
                                <StatusBadge status={task.status} />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  ))}
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
