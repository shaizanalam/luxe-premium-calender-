import type {
  Department,
  PrepStatus,
  TaskPriority,
  TaskStatus,
} from "@/lib/types";

const PRIORITY_DOTS: Record<TaskPriority, string> = {
  Low: "bg-[var(--text-muted)]/60",
  Normal: "bg-[var(--text-muted)]",
  High: "bg-[var(--accent)]",
  Urgent: "bg-[var(--danger)]",
};

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${PRIORITY_DOTS[priority]}`}
      />
      <span>{priority}</span>
    </span>
  );
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  if (status === "Done") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] text-xs font-medium bg-[var(--status-ok-soft)] text-[var(--status-ok)]">
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-[var(--status-ok)]"
        />
        Done
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full ${
          status === "In Progress"
            ? "bg-[var(--accent)]"
            : "bg-[var(--text-muted)]/60"
        }`}
      />
      {status}
    </span>
  );
}

export function PrepStatusBadge({ status }: { status: PrepStatus }) {
  const isReady = status === "Ready";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
        isReady
          ? "px-2 py-0.5 rounded-[6px] bg-[var(--status-ok-soft)] text-[var(--status-ok)]"
          : "text-[var(--text-secondary)]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full ${
          isReady
            ? "bg-[var(--status-ok)]"
            : status === "In Progress"
            ? "bg-[var(--accent)]"
            : "bg-[var(--text-muted)]/60"
        }`}
      />
      {status}
    </span>
  );
}

export function DepartmentChip({ department }: { department: Department }) {
  return (
    <span className="text-xs text-[var(--text-muted)]">{department}</span>
  );
}
