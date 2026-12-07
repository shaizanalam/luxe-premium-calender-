"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { canEditTaskDetails, canUpdateTaskStatus } from "@/lib/permissions";
import { formatReadableDate, isTaskOverdue } from "@/lib/date";
import { buildWhatsAppShareUrl } from "@/lib/utils";
import {
  DEPARTMENTS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Department,
  type Task,
  type TaskPriority,
} from "@/lib/types";
import { PriorityBadge } from "@/components/ui/Badges";
import { CustomSelect } from "@/components/ui/Controls";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import {
  BellRing,
  Calendar,
  CalendarRange,
  Check,
  ExternalLink,
  Lock,
  Trash2,
  User,
  X,
} from "lucide-react";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function TaskDrawer() {
  const { tasks, selectedTaskId, setSelectedTaskId } = useWorkspace();
  const task = tasks.find((t) => t.id === selectedTaskId) ?? null;

  return (
    <AnimatePresence>
      {task && (
        <TaskDrawerContent
          key={`${task.id}-${task.updated_at}`}
          task={task}
          onClose={() => setSelectedTaskId(null)}
        />
      )}
    </AnimatePresence>
  );
}

function TaskDrawerContent({
  task,
  onClose,
}: {
  task: Task;
  onClose: () => void;
}) {
  const {
    data,
    members,
    festivals,
    updateTaskStatus,
    updateTaskFields,
    deleteTask,
    nudgeTask,
  } = useWorkspace();

  const currentMember = data.currentMember;
  const isLeader = canEditTaskDetails(currentMember);
  const canToggleStatus = canUpdateTaskStatus(currentMember, task);

  const [taskName, setTaskName] = useState(task.task_name);
  const [assignedTo, setAssignedTo] = useState(task.assigned_to ?? "");
  const [taskDate, setTaskDate] = useState(task.task_date);
  const [deadline, setDeadline] = useState(task.deadline ?? "");
  const [department, setDepartment] = useState<Department>(task.department);
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [relatedFestival, setRelatedFestival] = useState(
    task.related_festival ?? ""
  );
  const [description, setDescription] = useState(task.description ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const assignee = members.find((m) => m.id === task.assigned_to) ?? null;
  const festival =
    festivals.find((f) => f.id === task.related_festival) ?? null;
  const overdue = isTaskOverdue(task, data.todayIST);
  const stepIndex = Math.max(0, TASK_STATUSES.indexOf(task.status));

  const memberOptions = useMemo(
    () => [
      { value: "", label: "Unassigned" },
      ...members
        .filter((m) => m.active || m.id === assignedTo)
        .map((m) => ({ value: m.id, label: `${m.name} (${m.department})` })),
    ],
    [assignedTo, members]
  );

  const deptOptions = useMemo(
    () => DEPARTMENTS.map((d) => ({ value: d, label: d })),
    []
  );

  const priorityOptions = useMemo(
    () => TASK_PRIORITIES.map((p) => ({ value: p, label: p })),
    []
  );

  const festivalOptions = useMemo(
    () => [
      { value: "", label: "None" },
      ...festivals.map((f) => ({ value: f.id, label: f.festival_name })),
    ],
    [festivals]
  );

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLeader) return;
    setSaving(true);
    await updateTaskFields(task.id, {
      task_name: taskName.trim(),
      assigned_to: assignedTo || null,
      task_date: taskDate,
      deadline: deadline || null,
      department,
      priority,
      related_festival: relatedFestival || null,
      description: description.trim() || null,
    });
    setSaving(false);
  };

  const whatsappUrl = buildWhatsAppShareUrl(
    assignee?.phone,
    `Hi ${assignee?.name ?? "team"}, quick reminder on Luxe Calendar task "${
      task.task_name
    }" (scheduled ${task.task_date}${
      task.deadline ? `, deadline ${task.deadline}` : ""
    }).`
  );

  return (
    <div className="fixed inset-0 z-50">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="absolute inset-0 bg-black/45 backdrop-blur-[5px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={task.task_name}
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ duration: 0.34, ease: EXPO }}
        className="absolute inset-x-0 bottom-0 top-auto max-h-[90dvh] sm:max-h-none sm:inset-auto sm:bottom-3 sm:right-3 sm:top-3 flex w-full sm:w-[min(460px,calc(100vw-24px))]"
      >
        <LiquidGlass
          radius={20}
          bevelDepth={14}
          scale={32}
          aberration={2}
          frost={0.9}
          tint={0.08}
          className="flex-1 flex flex-col overflow-hidden border border-[var(--border-strong)] shadow-[var(--shadow-popover)]"
          style={{ backgroundColor: "var(--glass)" }}
          contentClassName="flex flex-1 flex-col min-h-0"
        >
        <div
          aria-hidden="true"
          className="sm:hidden w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mt-2.5 shrink-0"
        />
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 sm:py-4 border-b border-[var(--line)]">
          <div className="flex items-center gap-3 min-w-0">
            <PriorityBadge priority={task.priority} />
            {overdue && (
              <span className="text-xs font-medium text-[var(--overdue)]">
                Overdue
              </span>
            )}
            {!canToggleStatus && (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                <Lock className="w-3 h-3" strokeWidth={1.5} /> View only
              </span>
            )}
          </div>
          <IconButton
            variant="ghost"
            size="sm"
            label="Close drawer"
            icon={<Icon icon={X} />}
            onClick={onClose}
          />
        </div>

        <div className="flex-1 overflow-y-auto p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-5">
          {/* 3-Step Task Status Stepper */}
          <div className="rounded-[10px] p-4 bg-[var(--surface-2)] space-y-3">
            <div className="flex items-center justify-between type-meta">
              <span className="font-medium text-[var(--text-secondary)]">
                Progress
              </span>
              {task.completed_on ? (
                <span className="tabular-nums text-[var(--status-ok)] font-medium">
                  Completed {formatReadableDate(task.completed_on)}
                </span>
              ) : !canToggleStatus ? (
                <span className="text-[var(--text-muted)]">
                  Assigned to {assignee?.name ?? "Unassigned"}
                </span>
              ) : null}
            </div>

            <div className="relative grid grid-cols-3 pt-1">
              <span
                aria-hidden="true"
                className="absolute left-[16.66%] right-[16.66%] top-[15px] h-[2px] rounded-full bg-[var(--line)]"
              >
                <motion.span
                  className={`block h-full origin-left rounded-full ${
                    task.status === "Done"
                      ? "bg-[var(--status-ok)]"
                      : "bg-[var(--accent)]"
                  }`}
                  initial={false}
                  animate={{ scaleX: stepIndex / 2 }}
                  transition={{ duration: 0.45, ease: EXPO }}
                />
              </span>

              {TASK_STATUSES.map((option, idx) => {
                const reached = idx <= stepIndex;
                const current = idx === stepIndex;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={!canToggleStatus}
                    onClick={() => updateTaskStatus(task.id, option)}
                    className="relative flex flex-col items-center gap-1.5 text-center disabled:cursor-not-allowed group"
                  >
                    <motion.span
                      initial={false}
                      animate={{ scale: current ? 1.06 : 1 }}
                      transition={{ duration: 0.3, ease: BACK }}
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-medium border transition-colors ${
                        reached
                          ? task.status === "Done"
                            ? "bg-[var(--status-ok)] border-[var(--status-ok)] text-white"
                            : "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]"
                          : "bg-[var(--surface)] border-[var(--border-strong)] text-[var(--text-muted)] group-hover:border-[var(--text-muted)]"
                      }`}
                    >
                      {reached ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={2} />
                      ) : (
                        idx + 1
                      )}
                    </motion.span>
                    <span
                      className={`type-micro transition-colors ${
                        current
                          ? "font-semibold text-[var(--text)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {option}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {isLeader ? (
            <form onSubmit={handleSaveDetails} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Task name
                </label>
                <input
                  type="text"
                  required
                  value={taskName}
                  onChange={(e) => setTaskName(e.target.value)}
                  className="w-full min-h-[44px] rounded-[6px] px-3.5 py-2 text-base sm:text-sm font-medium bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Assigned to
                  </label>
                  <CustomSelect
                    aria-label="Assigned to"
                    value={assignedTo}
                    onChange={setAssignedTo}
                    options={memberOptions}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Department
                  </label>
                  <CustomSelect
                    aria-label="Department"
                    value={department}
                    onChange={(val) => setDepartment(val as Department)}
                    options={deptOptions}
                    align="right"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Scheduled date
                  </label>
                  <input
                    type="date"
                    required
                    value={taskDate}
                    onChange={(e) => setTaskDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-[6px] px-3 py-2 text-base sm:text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full min-h-[44px] rounded-[6px] px-3 py-2 text-base sm:text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Priority
                  </label>
                  <CustomSelect
                    aria-label="Priority"
                    value={priority}
                    onChange={(val) => setPriority(val as TaskPriority)}
                    options={priorityOptions}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Campaign
                  </label>
                  <CustomSelect
                    aria-label="Campaign"
                    value={relatedFestival}
                    onChange={setRelatedFestival}
                    options={festivalOptions}
                    align="right"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Notes &amp; deliverables
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instructions, product SKU notes, links, or deliverables"
                  className="w-full rounded-[6px] px-3.5 py-2.5 text-base sm:text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button
                  variant="destructive"
                  size="md"
                  label="Delete task"
                  icon={<Icon icon={Trash2} />}
                  onClick={() => deleteTask(task.id)}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={saving}
                  label={saving ? "Saving" : "Save changes"}
                />
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <h2 className="font-display text-[22px] leading-[1.18] font-medium text-[var(--text)]">
                {task.task_name}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[10px] p-3.5 bg-[var(--surface-2)]">
                  <span className="type-micro text-[var(--text-muted)] flex items-center gap-1">
                    <User className="w-3.5 h-3.5" strokeWidth={1.5} /> Assigned to
                  </span>
                  <p className="text-[15px] sm:text-sm font-semibold mt-1 text-[var(--text)]">
                    {assignee?.name ?? "Unassigned"}
                  </p>
                </div>
                <div className="rounded-[10px] p-3.5 bg-[var(--surface-2)]">
                  <span className="type-micro text-[var(--text-muted)] flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" strokeWidth={1.5} /> Due
                  </span>
                  <p className="tabular-nums text-[15px] sm:text-sm font-semibold mt-1 text-[var(--text)]">
                    {formatReadableDate(task.deadline ?? task.task_date)}
                  </p>
                </div>
              </div>
              {festival && (
                <div className="rounded-[10px] p-3.5 bg-[var(--surface-2)] type-meta flex items-center gap-2">
                  <CalendarRange
                    className="w-4 h-4 text-[var(--accent)]"
                    strokeWidth={1.5}
                  />
                  <span>
                    Campaign:{" "}
                    <span className="font-semibold text-[var(--text-primary)]">
                      {festival.festival_name}
                    </span>
                  </span>
                </div>
              )}
              <div>
                <p className="text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Instructions
                </p>
                <p className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap rounded-[10px] p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                  {task.description || "No additional notes provided"}
                </p>
              </div>
            </div>
          )}

          {/* Owner / Manager Follow-up Actions */}
          {isLeader && task.assigned_to && (
            <div className="pt-4 border-t border-[var(--line)] space-y-2.5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Follow up
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  label="Send nudge"
                  icon={<Icon icon={BellRing} />}
                  clickAction={async () => {
                    await nudgeTask(task.id);
                  }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  label="Message on WhatsApp"
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  icon={<Icon icon={ExternalLink} />}
                />
              </div>
            </div>
          )}
        </div>
        </LiquidGlass>
      </motion.aside>
    </div>
  );
}
