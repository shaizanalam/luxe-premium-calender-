import { Suspense } from "react";
import { TasksWorkspace } from "@/components/tasks/TasksWorkspace";

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="atelier-panel rounded-[10px] p-8 text-xs text-[var(--text-muted)]">
          Loading views
        </div>
      }
    >
      <TasksWorkspace />
    </Suspense>
  );
}
