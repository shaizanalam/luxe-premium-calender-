import { WorkspaceGate } from "@/components/workspace/WorkspaceGate";
import { FestivalWorkspace } from "@/components/festivals/FestivalWorkspace";

export const dynamic = "force-dynamic";

export default function FestivalsPage() {
  return (
    <WorkspaceGate>
      <FestivalWorkspace />
    </WorkspaceGate>
  );
}
