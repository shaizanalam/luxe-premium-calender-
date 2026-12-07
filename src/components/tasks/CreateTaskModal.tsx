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
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { Plus, X } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";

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
        className="animate-modal-in w-full max-w-lg"
      >
        <LiquidGlass
          radius={22}
          bevelDepth={14}
          scale={32}
          aberration={2}
          frost={0.9}
          tint={0.08}
          className="border border-[var(--border-strong)] shadow-[var(--shadow-popover)] max-h-[90dvh] overflow-y-auto pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-0"
          style={{ backgroundColor: "var(--glass)" }}
        >
        <div
          aria-hidden="true"
          className="sm:hidden w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mt-2.5"
        />
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
          <div>
            <h2 className="font-display text-lg font-medium">
              Assign new task
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Notifies the assigned owner immediately
            </p>
          </div>
          <IconButton
            variant="ghost"
            size="sm"
            label="Close modal"
            icon={<Icon icon={X} />}
            onClick={onClose}
          />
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
              className="w-full min-h-[44px] rounded-[6px] px-3.5 py-2 text-base sm:text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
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
              className="w-full min-h-[44px] rounded-[6px] px-3.5 py-2 text-base sm:text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              size="md"
              label="Cancel"
              onClick={onClose}
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={submitting}
              icon={<Icon icon={Plus} />}
              label={submitting ? "Creating" : "Create and notify"}
            />
          </div>
        </form>
        </LiquidGlass>
      </div>
    </div>
  );
}
