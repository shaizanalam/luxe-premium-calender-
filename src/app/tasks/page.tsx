import { Suspense } from "react";
import { WorkspaceGate } from "@/components/workspace/WorkspaceGate";
import { TasksWorkspace } from "@/components/tasks/TasksWorkspace";

export const dynamic = "force-dynamic";

export default function TasksPage() {
  return (
    <WorkspaceGate>
      <Suspense
        fallback={
          <div className="atelier-panel rounded-[10px] p-8 text-xs text-[var(--text-muted)]">
            Loading views
          </div>
        }
      >
        <TasksWorkspace />
      </Suspense>
    </WorkspaceGate>
  );
}
