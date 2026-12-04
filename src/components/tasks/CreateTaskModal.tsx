"use client";

import { useEffect, useMemo, useState } from "react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import {
  DEPARTMENTS,
  TASK_PRIORITIES,
  type Department,
  type TaskPriority,
} from "@/lib/types";
import { CustomSelect } from "@/components/ui/Controls";
import { Plus, X } from "lucide-react";

export function CreateTaskModal() {
  const {
    data,
    members,
    createTaskModalOpen,
    createTaskDefaultDate,
    createTaskDefaultAssignee,
    closeCreateTaskModal,
  } = useWorkspace();

  if (!createTaskModalOpen) return null;

  const initialDate = createTaskDefaultDate ?? data.todayIST;
  const initialAssignee = createTaskDefaultAssignee ?? "";
  const prefilledMember = members.find((m) => m.id === initialAssignee);

  return (
    <CreateTaskForm
      key={`${initialDate}-${initialAssignee}`}
      initialDate={initialDate}
      initialAssignee={initialAssignee}
      initialDepartment={prefilledMember?.department ?? "Social Media"}
      onClose={closeCreateTaskModal}
    />
  );
}

function CreateTaskForm({
  initialDate,
  initialAssignee,
  initialDepartment,
  onClose,
}: {
  initialDate: string;
  initialAssignee: string;
  initialDepartment: Department;
  onClose: () => void;
}) {
  const { members, festivals, createTask } = useWorkspace();

  const [taskName, setTaskName] = useState("");
  const [assignedTo, setAssignedTo] = useState(initialAssignee);
  const [taskDate, setTaskDate] = useState(initialDate);
  const [deadline, setDeadline] = useState(initialDate);
  const [department, setDepartment] = useState<Department>(initialDepartment);
  const [priority, setPriority] = useState<TaskPriority>("Normal");
  const [relatedFestival, setRelatedFestival] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const memberOptions = useMemo(
    () => [
      { value: "", label: "Select member" },
      ...members
        .filter((m) => m.active)
        .map((m) => ({ value: m.id, label: `${m.name} (${m.department})` })),
    ],
    [members]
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await createTask({
      task_name: taskName.trim(),
      assigned_to: assignedTo || null,
      task_date: taskDate,
      deadline: deadline || null,
      department,
      priority,
      status: "To Do",
      related_festival: relatedFestival || null,
      description: description.trim() || null,
    });
    setSubmitting(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Assign new task"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-lg atelier-glass rounded-t-[12px] sm:rounded-[10px] max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
          <div>
            <h2 className="font-display text-lg font-medium">
              Assign new task
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Notifies the assigned owner immediately
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Task name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              placeholder="Shoot macro reel for Heritage Gold Watch"
              className="w-full rounded-[6px] px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Assigned person
              </label>
              <CustomSelect
                aria-label="Assigned person"
                value={assignedTo}
                onChange={(nextId) => {
                  setAssignedTo(nextId);
                  const found = members.find((m) => m.id === nextId);
                  if (found) setDepartment(found.department);
                }}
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
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Scheduled date
              </label>
              <input
                type="date"
                required
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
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
                className="w-full rounded-[6px] px-3 py-2 text-sm tabular-nums bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
                Festival campaign
              </label>
              <CustomSelect
                aria-label="Festival campaign"
                value={relatedFestival}
                onChange={setRelatedFestival}
                options={festivalOptions}
                align="right"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Notes
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Deliverables, links, or SKU focus"
              className="w-full rounded-[6px] px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[6px] text-xs font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] text-xs font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] transition-[background-color,transform] disabled:opacity-60"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              {submitting ? "Creating" : "Create and notify"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
