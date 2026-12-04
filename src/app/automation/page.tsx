import { WorkspaceGate } from "@/components/workspace/WorkspaceGate";
import { AutomationConsole } from "@/components/automation/AutomationConsole";

export const dynamic = "force-dynamic";

export default function AutomationPage() {
  return (
    <WorkspaceGate>
      <AutomationConsole />
    </WorkspaceGate>
  );
}
