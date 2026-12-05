"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import {
  canManageWorkspace,
  canUpdateTaskStatus,
  canViewTask,
} from "@/lib/permissions";
import { diffDays, formatShortDate, isTaskOverdue } from "@/lib/date";
import { KpiBar, type KpiFilter } from "@/components/dashboard/KpiBar";
import { OperationsPulse } from "@/components/dashboard/OperationsPulse";
import { DepartmentChip, PriorityBadge } from "@/components/ui/Badges";
import { CustomSelect, Segmented, StatusControl } from "@/components/ui/Controls";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import {
  DEPARTMENTS,
  type Task,
  type TeamMember,
} from "@/lib/types";
import { CalendarClock, CalendarRange, Check, Lock, Plus } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";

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
      if (currentMember && !canViewTask(currentMember, t)) {
        return false;
      }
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
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="type-page-title text-[var(--text-primary)]">
            {filterTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLeader && (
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
          )}

          <div className={isLeader ? "grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto" : "w-full sm:w-auto"}>
            {isLeader && (
              <CustomSelect
                aria-label="Filter by department"
                value={deptFilter}
                onChange={setDeptFilter}
                options={deptOptions}
                className="w-full sm:min-w-[155px]"
              />
            )}

            <Button
              as={Link}
              href="/tasks"
              variant="secondary"
              size="md"
              label="All views"
              width="100%"
              className="sm:w-auto"
            />
          </div>
        </div>
      </div>

      <KpiBar
        tasks={tasks}
        todayIST={todayIST}
        activeFilter={kpiFilter}
        onSelectFilter={setKpiFilter}
      />

      {isLeader && <OperationsPulse tasks={tasks} todayIST={todayIST} />}

      {activeFestivalAlerts.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pl-3 border-l-2 border-l-[var(--accent)] py-1 type-meta">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarRange
              className="w-4 h-4 text-[var(--accent)] shrink-0"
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
            className="type-meta font-medium text-[var(--accent)] hover:underline shrink-0"
          >
            Open timeline
          </Link>
        </div>
      )}

      {groupedByPerson.length === 0 ? (
        <div className="atelier-panel rounded-[16px] p-10 text-center space-y-3">
          <CalendarClock
            className="w-7 h-7 text-[var(--text-muted)] mx-auto"
            strokeWidth={1.5}
          />
          <h2 className="type-section-title">No tasks match this view</h2>
          <p className="type-meta text-[var(--text-secondary)] max-w-[44ch] mx-auto">
            {onlyMine
              ? "You have no scheduled tasks in this filter"
              : kpiFilter === "all"
                ? "Nothing is scheduled for today yet"
                : "No tasks match this selection"}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {(onlyMine || deptFilter !== "ALL" || kpiFilter !== "all") && (
              <Button
                variant="secondary"
                size="sm"
                label="Reset filters"
                onClick={() => {
                  setOnlyMine(false);
                  setDeptFilter("ALL");
                  setKpiFilter("all");
                }}
              />
            )}
            <Button
              as={Link}
              href="/tasks?view=upcoming"
              variant="secondary"
              size="sm"
              label="View upcoming 7 days"
            />
          </div>
        </div>
      ) : (
        /* Dedicated Card Per Person with Header Band + Nested Task Rows */
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          {groupedByPerson.map(({ member, tasks: personTasks }) => {
            const isSelf = member?.id === currentMember?.id;
            const doneCount = personTasks.filter(
              (t) => t.status === "Done"
            ).length;
            const progressPct =
              personTasks.length > 0
                ? Math.round((doneCount / personTasks.length) * 100)
                : 0;

            return (
              <section
                key={member?.id ?? "unassigned"}
                aria-label={member ? `Tasks for ${member.name}` : "Unassigned tasks"}
                className="atelier-panel rounded-[18px] overflow-visible"
              >
                {/* Dedicated Person Card Header */}
                <div className="px-4 sm:px-5 py-3.5 rounded-t-[18px] bg-[var(--surface-2)]/55 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar
                      name={member?.name}
                      avatarUrl={member?.avatar_url}
                      size="md"
                      highlight={isSelf}
                    />

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h2 className="type-section-title text-[var(--text-primary)] truncate">
                          {member ? member.name : "Unassigned"}
                        </h2>
                        {isSelf && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--text-primary)] type-micro font-semibold tracking-wide uppercase shrink-0">
                            You
                          </span>
                        )}
                      </div>
                      {member && (
                        <p className="type-meta text-[var(--text-secondary)] truncate">
                          {member.department} · {member.role}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="flex items-center gap-2">
                      <span className="hidden sm:inline-block w-12 h-1.5 rounded-full bg-[var(--surface)] border border-[var(--border-hairline)] overflow-hidden">
                        <span
                          className="block h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </span>
                      <span className="type-meta font-semibold tabular-nums text-[var(--text-primary)] px-2.5 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-hairline)]">
                        {doneCount}/{personTasks.length}
                      </span>
                    </div>

                    {isLeader && member && (
                      <IconButton
                        variant="secondary"
                        size="sm"
                        label={`Assign task to ${member.name}`}
                        tooltip={`Assign task to ${member.name}`}
                        icon={<Icon icon={Plus} />}
                        onClick={() => openCreateTaskModal(todayIST, member.id)}
                      />
                    )}
                  </div>
                </div>

                {/* Person's Tasks Nested Inside the Same Card */}
                <div className="divide-y divide-[var(--border-hairline)]">
                  {personTasks.map((task, idx) => {
                    const editable = canUpdateTaskStatus(currentMember, task);
                    const overdue = isTaskOverdue(task, todayIST);
                    const linkedFest = task.related_festival
                      ? festivals.find((f) => f.id === task.related_festival)
                      : null;
                    const isDone = task.status === "Done";
                    const isLast = idx === personTasks.length - 1;

                    return (
                      <div
                        key={task.id}
                        className={`px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)]/45 transition-colors ${
                          isLast ? "rounded-b-[18px]" : ""
                        }`}
                      >
                        {/* Leading Quick-Check / Lock Mobile App Trigger */}
                        {editable ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateTaskStatus(
                                task.id,
                                isDone ? "In Progress" : "Done"
                              )
                            }
                            aria-label={
                              isDone
                                ? `Mark ${task.task_name} in progress`
                                : `Mark ${task.task_name} done`
                            }
                            className="w-11 h-11 -ml-1.5 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                          >
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${isDone
                                ? "bg-[var(--status-ok)] border-[var(--status-ok)] text-[var(--btn-primary-ink)]"
                                : task.status === "In Progress"
                                  ? "border-[var(--accent)] border-[2px] bg-[var(--accent-soft)]"
                                  : "border-[var(--border-strong)] bg-[var(--surface)]"
                                }`}
                            >
                              {isDone && (
                                <Check className="w-3 h-3" strokeWidth={2.5} />
                              )}
                            </span>
                          </button>
                        ) : (
                          <span
                            className="w-8 h-8 flex items-center justify-center text-[var(--text-muted)] shrink-0"
                            title="Only the assigned owner or a manager can update status"
                          >
                            <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="text-left flex-1 min-w-0 space-y-1.5 active:opacity-80 transition-opacity"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`type-task-title ${isDone
                                ? "line-through text-[var(--text-muted)]"
                                : "text-[var(--text-primary)] font-medium"
                                }`}
                            >
                              {task.task_name}
                            </span>
                            {overdue && (
                              <span className="type-micro font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-[5px] bg-[var(--danger-soft)] text-[var(--danger-text)]">
                                Overdue
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 type-meta text-[var(--text-secondary)]">
                            <PriorityBadge priority={task.priority} />
                            {(!member || member.department !== task.department) && (
                              <>
                                <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                                <DepartmentChip department={task.department} />
                              </>
                            )}
                            {(task.deadline || overdue) && (
                              <>
                                <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                                <span
                                  className={`tabular-nums ${overdue
                                    ? "text-[var(--danger-text)] font-medium"
                                    : "text-[var(--text-secondary)]"
                                    }`}
                                >
                                  Due{" "}
                                  {formatShortDate(
                                    task.deadline ?? task.task_date
                                  )}
                                </span>
                              </>
                            )}
                            {linkedFest && (
                              <>
                                <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
                                <span className="text-[var(--text-muted)] truncate max-w-[180px]">
                                  {linkedFest.festival_name}
                                </span>
                              </>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center justify-end shrink-0">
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
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
