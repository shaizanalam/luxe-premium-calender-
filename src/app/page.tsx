import { WorkspaceGate } from "@/components/workspace/WorkspaceGate";
import { TodayWorkspace } from "@/components/dashboard/TodayWorkspace";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <WorkspaceGate>
      <TodayWorkspace />
    </WorkspaceGate>
  );
}
