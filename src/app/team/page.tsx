import { WorkspaceGate } from "@/components/workspace/WorkspaceGate";
import { TeamDirectory } from "@/components/team/TeamDirectory";

export const dynamic = "force-dynamic";

export default function TeamPage() {
  return (
    <WorkspaceGate>
      <TeamDirectory />
    </WorkspaceGate>
  );
}
