"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { canManageWorkspace } from "@/lib/permissions";
import {
  addDays,
  diffDays,
  formatReadableDate,
  formatShortDate,
} from "@/lib/date";
import {
  DEPARTMENTS,
  PREP_STATUSES,
  TASK_PRIORITIES,
  type Department,
  type PrepStatus,
  type TaskPriority,
} from "@/lib/types";
import {
  DepartmentChip,
  PrepStatusBadge,
  PriorityBadge,
} from "@/components/ui/Badges";
import { CustomSelect } from "@/components/ui/Controls";
import {
  CalendarRange,
  ChevronDown,
  ChevronUp,
  ListChecks,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";

function ReadinessRing({ pct }: { pct: number }) {
  const r = 13;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const dashOffset = c - (clamped / 100) * c;

  return (
    <div
      className="relative inline-flex items-center justify-center w-9 h-9 shrink-0"
      aria-label={`${clamped}% campaign prep readiness`}
      title={`${clamped}% tasks completed`}
    >
      <svg width="36" height="36" viewBox="0 0 36 36" className="-rotate-90">
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="var(--border-hairline)"
          strokeWidth="2.5"
        />
        <motion.circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke={clamped >= 100 ? "var(--status-ok)" : "var(--accent)"}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute text-[9px] font-medium tabular-nums text-[var(--text-secondary)]">
        {clamped}%
      </span>
    </div>
  );
}

export function FestivalWorkspace() {
  const {
    data,
    festivals,
    tasks,
    members,
    templates,
    createFestival,
    updateFestival,
    deleteFestival,
    generateFestivalTasks,
    updateTemplate,
  } = useWorkspace();

  const isLeader = canManageWorkspace(data.currentMember);
  const todayIST = data.todayIST;

  const [addOpen, setAddOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredBar, setHoveredBar] = useState<{
    id: string;
    name: string;
    prepStart: string;
    festivalDate: string;
    done: number;
    total: number;
    status: PrepStatus;
    daysToEvent: number;
    x: number;
    y: number;
  } | null>(null);

  const [festivalName, setFestivalName] = useState("");
  const [festivalDate, setFestivalDate] = useState(todayIST);
  const [assignedTeam, setAssignedTeam] = useState("");
  const [campaignNotes, setCampaignNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!hoveredBar) return;
    const dismiss = () => setHoveredBar(null);
    window.addEventListener("scroll", dismiss, true);
    return () => window.removeEventListener("scroll", dismiss, true);
  }, [hoveredBar]);

  useEffect(() => {
    if (!addOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addOpen]);

  const sortedFestivals = useMemo(
    () =>
      [...festivals].sort((a, b) =>
        a.prep_start_date.localeCompare(b.prep_start_date)
      ),
    [festivals]
  );

  const activeFestival = useMemo(() => {
    if (sortedFestivals.length === 0) return null;
    if (selectedId) {
      const found = sortedFestivals.find((f) => f.id === selectedId);
      if (found) return found;
    }
    return (
      sortedFestivals.find((f) => f.festival_date >= todayIST) ??
      sortedFestivals[0]
    );
  }, [selectedId, sortedFestivals, todayIST]);

  const timeline = useMemo(() => {
    const startCandidates = [
      addDays(todayIST, -5),
      ...sortedFestivals.map((f) => addDays(f.prep_start_date, -2)),
    ].sort();
    const endCandidates = [
      addDays(todayIST, 28),
      ...sortedFestivals.map((f) => addDays(f.festival_date, 3)),
    ].sort();

    const startDate = startCandidates[0];
    const endDate = endCandidates[endCandidates.length - 1];
    const totalDays = Math.max(28, diffDays(startDate, endDate));

    const toPct = (dateStr: string) =>
      Math.max(0, Math.min(100, (diffDays(startDate, dateStr) / totalDays) * 100));

    const ticks: Array<{ date: string; label: string; pct: number }> = [];
    const step = totalDays > 56 ? 14 : 7;
    for (let d = 0; d <= totalDays; d += step) {
      const dt = addDays(startDate, d);
      ticks.push({
        date: dt,
        label: formatShortDate(dt),
        pct: (d / totalDays) * 100,
      });
    }

    return {
      startDate,
      endDate,
      totalDays,
      toPct,
      todayPct: toPct(todayIST),
      ticks,
    };
  }, [sortedFestivals, todayIST]);

  const handleAddFestival = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await createFestival({
      festival_name: festivalName.trim(),
      festival_date: festivalDate,
      assigned_team: assignedTeam || null,
      campaign_notes: campaignNotes.trim() || null,
    });
    setSubmitting(false);
    if (ok) {
      setFestivalName("");
      setCampaignNotes("");
      setAddOpen(false);
    }
  };

  const prepStatusOptions = useMemo(
    () => PREP_STATUSES.map((s) => ({ value: s, label: s })),
    []
  );

  const deptOptions = useMemo(
    () => DEPARTMENTS.map((d) => ({ value: d, label: d })),
    []
  );

  const priorityOptions = useMemo(
    () => TASK_PRIORITIES.map((p) => ({ value: p, label: p })),
    []
  );

  const memberOptions = useMemo(
    () => [
      { value: "", label: "Select campaign lead" },
      ...members
        .filter((m) => m.active)
        .map((m) => ({ value: m.id, label: `${m.name} (${m.department})` })),
    ],
    [members]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="type-page-title text-[var(--text-primary)]">
            Festival calendar
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-[60ch]">
            Prep starts 10 days before each festival. Watch overlapping drops
            and readiness at a glance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            label="Prep template"
            icon={<Icon icon={ListChecks} />}
            endContent={<Icon icon={templateOpen ? ChevronUp : ChevronDown} />}
            onClick={() => setTemplateOpen((o) => !o)}
          />
          {isLeader && (
            <Button
              variant="primary"
              size="md"
              label="Add festival"
              icon={<Icon icon={Plus} />}
              onClick={() => setAddOpen(true)}
            />
          )}
        </div>
      </div>

      {/* Collapsible Prep Template Editor */}
      {templateOpen && (
        <section className="atelier-panel rounded-[10px]">
          <div className="px-4 py-3 bg-[var(--surface-2)] rounded-t-[10px]">
            <h2 className="text-sm font-medium">Default prep checklist</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Used when creating prep tasks 10 days before a festival launch
            </p>
          </div>

          <div className="divide-y divide-[var(--border-hairline)]">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <span className="tabular-nums font-medium text-[var(--accent)] w-20 shrink-0">
                    {tpl.days_before === 0
                      ? "Launch day"
                      : `${tpl.days_before}d before`}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)] truncate">
                      {tpl.task_name}
                    </p>
                    <p className="text-[var(--text-muted)] truncate">
                      {tpl.description}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isLeader ? (
                    <>
                      <CustomSelect
                        aria-label={`Department for ${tpl.task_name}`}
                        value={tpl.department}
                        onChange={(val) =>
                          updateTemplate(tpl.id, {
                            department: val as Department,
                          })
                        }
                        options={deptOptions}
                        className="w-32"
                        align="right"
                      />
                      <CustomSelect
                        aria-label={`Priority for ${tpl.task_name}`}
                        value={tpl.priority}
                        onChange={(val) =>
                          updateTemplate(tpl.id, {
                            priority: val as TaskPriority,
                          })
                        }
                        options={priorityOptions}
                        className="w-28"
                        align="right"
                      />
                      <label className="inline-flex items-center gap-1.5 cursor-pointer pl-1 text-[var(--text-secondary)]">
                        <input
                          type="checkbox"
                          checked={tpl.active}
                          onChange={(e) =>
                            updateTemplate(tpl.id, { active: e.target.checked })
                          }
                          className="accent-[var(--accent)]"
                        />
                        <span>Enabled</span>
                      </label>
                    </>
                  ) : (
                    <>
                      <DepartmentChip department={tpl.department} />
                      <PriorityBadge priority={tpl.priority} />
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Horizontal Campaign Timeline */}
      {sortedFestivals.length === 0 ? (
        <div className="atelier-panel rounded-[10px] p-10 text-center space-y-2">
          <CalendarRange
            className="w-7 h-7 text-[var(--text-muted)] mx-auto"
            strokeWidth={1.5}
          />
          <p className="text-sm font-medium">No campaigns scheduled yet</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Add Diwali, Eid, Christmas, or studio drops to see overlapping 10-day
            prep windows.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Mobile Campaign Cards (no horizontal Gantt scroll on phones) */}
          <div className="md:hidden space-y-2.5">
            {sortedFestivals.map((fest) => {
              const owner = members.find((m) => m.id === fest.assigned_team);
              const linkedTasks = tasks.filter(
                (t) => t.related_festival === fest.id
              );
              const doneTasks = linkedTasks.filter(
                (t) => t.status === "Done"
              ).length;
              const progressPct =
                linkedTasks.length > 0
                  ? Math.round((doneTasks / linkedTasks.length) * 100)
                  : fest.prep_status === "Ready"
                    ? 100
                    : 0;
              const selected = activeFestival?.id === fest.id;
              const daysToEvent = diffDays(todayIST, fest.festival_date);
              const daysToPrep = diffDays(todayIST, fest.prep_start_date);
              const isActiveWindow = daysToPrep <= 0 && daysToEvent >= 0;

              return (
                <button
                  key={`mob-${fest.id}`}
                  type="button"
                  onClick={() => setSelectedId(fest.id)}
                  className={`w-full text-left atelier-panel rounded-[16px] p-4 space-y-2.5 transition-colors active:scale-[0.99] ${
                    selected ? "ring-1 ring-[var(--accent)]" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="type-task-title font-semibold text-[var(--text-primary)] truncate">
                        {fest.festival_name}
                      </p>
                      <p className="type-meta text-[var(--text-secondary)] truncate mt-0.5">
                        {owner?.name ?? "Unassigned"} ·{" "}
                        {formatShortDate(fest.prep_start_date)} →{" "}
                        {formatShortDate(fest.festival_date)}
                      </p>
                    </div>
                    <span
                      className={`type-micro font-semibold tabular-nums px-2 py-0.5 rounded-full shrink-0 ${
                        isActiveWindow
                          ? "bg-[var(--accent-soft)] text-[var(--text)]"
                          : "bg-[var(--surface-2)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {daysToEvent >= 0
                        ? `${daysToEvent}d left`
                        : `${Math.abs(daysToEvent)}d ago`}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span className="type-micro tabular-nums text-[var(--text-secondary)] shrink-0">
                      {linkedTasks.length > 0
                        ? `${doneTasks}/${linkedTasks.length} tasks`
                        : fest.prep_status}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hidden md:block atelier-panel rounded-[10px] overflow-x-auto">
            <div className="min-w-[740px]">
              {/* Ruler Header */}
              <div className="flex bg-[var(--surface-2)] text-[11px] tabular-nums text-[var(--text-muted)]">
                <div className="w-56 sm:w-64 shrink-0 px-4 py-2.5 border-r border-[var(--line)] font-medium text-[var(--text-secondary)]">
                  Campaign
                </div>
                <div className="flex-1 relative h-9">
                  {timeline.ticks
                    .filter((tick) => Math.abs(tick.pct - timeline.todayPct) > 7)
                    .map((tick) => (
                      <span
                        key={tick.date}
                        style={{ left: `${tick.pct}%` }}
                        className={`absolute top-2.5 whitespace-nowrap px-1 ${tick.pct <= 4
                            ? "translate-x-0"
                            : tick.pct >= 96
                              ? "-translate-x-full"
                              : "-translate-x-1/2"
                          }`}
                      >
                        {tick.label}
                      </span>
                    ))}
                  {/* Today Brass Marker */}
                  <div
                    style={{ left: `${timeline.todayPct}%` }}
                    className={`absolute top-1.5 px-1.5 py-0.5 rounded-[4px] bg-[var(--accent)] text-[var(--accent-ink)] text-[10px] font-medium whitespace-nowrap z-10 ${timeline.todayPct <= 4
                        ? "translate-x-0"
                        : timeline.todayPct >= 96
                          ? "-translate-x-full"
                          : "-translate-x-1/2"
                      }`}
                  >
                    Today
                  </div>
                </div>
              </div>

              {/* Campaign Track Rows */}
              <div className="divide-y divide-[var(--border-hairline)]">
                {sortedFestivals.map((fest) => {
                  const owner = members.find(
                    (m) => m.id === fest.assigned_team
                  );
                  const linkedTasks = tasks.filter(
                    (t) => t.related_festival === fest.id
                  );
                  const doneTasks = linkedTasks.filter(
                    (t) => t.status === "Done"
                  ).length;
                  const progressPct =
                    linkedTasks.length > 0
                      ? Math.round((doneTasks / linkedTasks.length) * 100)
                      : fest.prep_status === "Ready"
                        ? 100
                        : 0;

                  const leftPct = timeline.toPct(fest.prep_start_date);
                  const rightPct = timeline.toPct(fest.festival_date);
                  const widthPct = Math.max(rightPct - leftPct, 2.5);
                  const selected = activeFestival?.id === fest.id;
                  const daysToEvent = diffDays(todayIST, fest.festival_date);
                  const daysToPrep = diffDays(todayIST, fest.prep_start_date);
                  const isActiveWindow = daysToPrep <= 0 && daysToEvent >= 0;

                  return (
                    <div
                      key={fest.id}
                      onClick={() => setSelectedId(fest.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(fest.id);
                        }
                      }}
                      className={`flex items-stretch cursor-pointer transition-colors ${selected
                          ? "bg-[var(--bg-subtle)]/75"
                          : "hover:bg-[var(--bg-hover)]/40"
                        }`}
                    >
                      {/* Left Campaign Label */}
                      <div className="w-56 sm:w-64 shrink-0 px-4 py-3.5 border-r border-[var(--border-hairline)] flex flex-col justify-center gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm truncate ${selected
                                ? "font-medium text-[var(--accent)]"
                                : "font-medium text-[var(--text-primary)]"
                              }`}
                          >
                            {fest.festival_name}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                          <span className="truncate">
                            {owner?.name ?? "Unassigned"}
                          </span>
                          <span>
                            {linkedTasks.length > 0
                              ? `${doneTasks}/${linkedTasks.length} done`
                              : formatShortDate(fest.festival_date)}
                          </span>
                        </div>
                      </div>

                      {/* Horizontal Bar Track */}
                      <div className="flex-1 relative min-h-[60px] flex items-center">
                        {/* Vertical week lines */}
                        {timeline.ticks.map((tick) => (
                          <div
                            key={tick.date}
                            style={{ left: `${tick.pct}%` }}
                            className="absolute inset-y-0 border-l border-[var(--border-hairline)] pointer-events-none"
                          />
                        ))}

                        {/* Continuous vertical Today line */}
                        <div
                          style={{ left: `${timeline.todayPct}%` }}
                          className="absolute inset-y-0 border-l-2 border-[var(--accent)]/85 pointer-events-none z-10"
                        />

                        {/* Prep Start to Launch Bar */}
                        <div
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          onMouseEnter={(e) => {
                            const rect =
                              e.currentTarget.getBoundingClientRect();
                            const cx = Math.min(
                              Math.max(rect.left + rect.width / 2, 120),
                              window.innerWidth - 120
                            );
                            setHoveredBar({
                              id: fest.id,
                              name: fest.festival_name,
                              prepStart: fest.prep_start_date,
                              festivalDate: fest.festival_date,
                              done: doneTasks,
                              total: linkedTasks.length,
                              status: fest.prep_status,
                              daysToEvent,
                              x: cx,
                              y: rect.top,
                            });
                          }}
                          onMouseLeave={() =>
                            setHoveredBar((cur) =>
                              cur?.id === fest.id ? null : cur
                            )
                          }
                          className={`relative h-8 rounded-[6px] overflow-hidden border shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-colors flex items-center px-2.5 ${selected
                              ? "border-[var(--bar-active-bg)] bg-[var(--bar-active-bg)] text-[var(--bar-active-ink)]"
                              : isActiveWindow
                                ? "border-[var(--border-strong)] bg-[var(--bar-window-bg)] text-[var(--bar-window-ink)]"
                                : "border-[var(--border-hairline)] bg-[var(--surface-2)] text-[var(--text)]"
                            }`}
                        >
                          {/* Readiness Fill */}
                          {progressPct > 0 && (
                            <div
                              style={{ width: `${progressPct}%` }}
                              className={`absolute inset-y-0 left-0 pointer-events-none ${selected
                                  ? "bg-[var(--accent-ink)]/20"
                                  : isActiveWindow
                                    ? "bg-[var(--bar-fill)]"
                                    : "bg-[var(--text)]/12"
                                }`}
                            />
                          )}
                          <div className="relative z-10 flex items-center justify-end gap-2 w-full text-[11px] tabular-nums whitespace-nowrap overflow-hidden">
                            <span className="font-medium truncate">
                              {daysToEvent === 0
                                ? "Launch today"
                                : formatShortDate(fest.festival_date)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Campaign Details Strip */}
          {activeFestival &&
            (() => {
              const owner = members.find(
                (m) => m.id === activeFestival.assigned_team
              );
              const linkedTasks = tasks
                .filter((t) => t.related_festival === activeFestival.id)
                .sort((a, b) => a.task_date.localeCompare(b.task_date));
              const doneTasks = linkedTasks.filter(
                (t) => t.status === "Done"
              ).length;
              const selectedProgressPct =
                linkedTasks.length > 0
                  ? Math.round((doneTasks / linkedTasks.length) * 100)
                  : activeFestival.prep_status === "Ready"
                    ? 100
                    : 0;

              return (
                <section className="atelier-panel rounded-[10px] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1 max-w-[65ch]">
                      <div className="flex flex-wrap items-center gap-3">
                        <ReadinessRing pct={selectedProgressPct} />
                        <h2 className="font-display text-xl font-medium">
                          {activeFestival.festival_name}
                        </h2>
                        {!isLeader && (
                          <PrepStatusBadge status={activeFestival.prep_status} />
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {activeFestival.campaign_notes || "No campaign notes"}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs tabular-nums text-[var(--text-muted)]">
                        <span>
                          Prep opens{" "}
                          <strong className="font-medium text-[var(--text-primary)]">
                            {formatShortDate(activeFestival.prep_start_date)}
                          </strong>
                        </span>
                        <span>
                          Festival day{" "}
                          <strong className="font-medium text-[var(--text-primary)]">
                            {formatReadableDate(activeFestival.festival_date)}
                          </strong>
                        </span>
                        <span>
                          Lead:{" "}
                          <strong className="font-medium text-[var(--text-primary)]">
                            {owner?.name ?? "Unassigned"}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {isLeader && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <CustomSelect
                          aria-label={`Prep status for ${activeFestival.festival_name}`}
                          value={activeFestival.prep_status}
                          onChange={(val) =>
                            updateFestival(activeFestival.id, {
                              prep_status: val as PrepStatus,
                            })
                          }
                          options={prepStatusOptions}
                          className="w-36"
                          align="right"
                        />
                        {!activeFestival.tasks_generated && (
                          <Button
                            variant="primary"
                            size="sm"
                            label="Create prep tasks"
                            icon={<Icon icon={ListChecks} />}
                            clickAction={() =>
                              generateFestivalTasks(activeFestival.id)
                            }
                          />
                        )}
                        <IconButton
                          variant="ghost"
                          size="sm"
                          label={`Delete ${activeFestival.festival_name}`}
                          icon={<Icon icon={Trash2} />}
                          onClick={() => deleteFestival(activeFestival.id)}
                          className="text-[var(--text-muted)] hover:text-[var(--danger-text)]"
                        />
                      </div>
                    )}
                  </div>

                  {linkedTasks.length > 0 && (
                    <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)] tabular-nums">
                        <span>Prep schedule</span>
                        <span>
                          {doneTasks}/{linkedTasks.length} completed
                        </span>
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                        {linkedTasks.map((t) => {
                          const assignee = members.find(
                            (m) => m.id === t.assigned_to
                          );
                          const isDone = t.status === "Done";
                          return (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] bg-[var(--bg-subtle)]/55 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${isDone
                                      ? "bg-[var(--status-ok)]"
                                      : "bg-[var(--accent)]"
                                    }`}
                                />
                                <span
                                  className={`truncate ${isDone
                                      ? "line-through text-[var(--text-muted)]"
                                      : "text-[var(--text-primary)]"
                                    }`}
                                >
                                  {t.task_name}
                                </span>
                              </div>
                              <span className="text-[11px] tabular-nums text-[var(--text-muted)] shrink-0">
                                {assignee
                                  ? assignee.name.split(" ")[0]
                                  : formatShortDate(t.task_date)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              );
            })()}
        </div>
      )}

      {/* Timeline Bar Floating Tooltip */}
      <AnimatePresence>
        {hoveredBar && (
          <motion.div
            key={hoveredBar.id}
            role="tooltip"
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            style={{ left: hoveredBar.x, top: hoveredBar.y - 8 }}
            className="fixed -translate-x-1/2 -translate-y-full z-40 pointer-events-none atelier-glass rounded-[8px] px-3 py-2 shadow-lg text-xs min-w-[210px]"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-[var(--text-primary)] truncate">
                {hoveredBar.name}
              </span>
              <span className="text-[11px] tabular-nums text-[var(--accent)] shrink-0">
                {hoveredBar.daysToEvent === 0
                  ? "Launch today"
                  : hoveredBar.daysToEvent > 0
                    ? `${hoveredBar.daysToEvent}d left`
                    : `${Math.abs(hoveredBar.daysToEvent)}d ago`}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 mt-1 text-[11px] tabular-nums text-[var(--text-secondary)]">
              <span>
                {formatShortDate(hoveredBar.prepStart)} –{" "}
                {formatShortDate(hoveredBar.festivalDate)}
              </span>
              <span>
                {hoveredBar.total > 0
                  ? `${hoveredBar.done}/${hoveredBar.total} done`
                  : hoveredBar.status}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Festival Modal */}
      {addOpen && (
        <div
          onClick={() => setAddOpen(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-[2px]"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add festival campaign"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-md atelier-glass rounded-t-[24px] sm:rounded-[16px] max-h-[90dvh] overflow-y-auto pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-0"
          >
            <div
              aria-hidden="true"
              className="sm:hidden w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mt-2.5"
            />
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
              <h2 className="font-display text-lg font-medium">
                Add festival campaign
              </h2>
              <IconButton
                variant="ghost"
                size="sm"
                label="Close dialog"
                icon={<Icon icon={X} />}
                onClick={() => setAddOpen(false)}
              />
            </div>
            <form onSubmit={handleAddFestival} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Campaign name
                </label>
                <input
                  type="text"
                  required
                  value={festivalName}
                  onChange={(e) => setFestivalName(e.target.value)}
                  placeholder="Diwali Heritage Collection"
                  className="w-full rounded-[6px] px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Festival date
                </label>
                <input
                  type="date"
                  required
                  value={festivalDate}
                  onChange={(e) => setFestivalDate(e.target.value)}
                  className="w-full rounded-[6px] px-3.5 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Prep starts automatically 10 days before this date
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Campaign lead
                </label>
                <CustomSelect
                  aria-label="Campaign lead"
                  value={assignedTeam}
                  onChange={setAssignedTeam}
                  options={memberOptions}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Product focus &amp; notes
                </label>
                <textarea
                  rows={3}
                  value={campaignNotes}
                  onChange={(e) => setCampaignNotes(e.target.value)}
                  placeholder="Hero watches, full-grain belts, acetate frames"
                  className="w-full rounded-[6px] px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  size="md"
                  label="Cancel"
                  onClick={() => setAddOpen(false)}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={submitting}
                  label={submitting ? "Saving" : "Save festival"}
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
