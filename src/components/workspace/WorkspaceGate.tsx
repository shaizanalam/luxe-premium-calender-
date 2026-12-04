import React from "react";
import { redirect } from "next/navigation";
import { loadWorkspaceData } from "@/lib/workspace-data";
import { SetupGuide } from "@/components/setup/SetupGuide";
import { PendingInviteScreen } from "@/components/auth/PendingInviteScreen";
import { WorkspaceProvider } from "@/components/workspace/WorkspaceProvider";
import { AppShell } from "@/components/shell/AppShell";

export async function WorkspaceGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const data = await loadWorkspaceData();

  if (!data.configured) {
    return <SetupGuide />;
  }

  if (data.schemaReady === false) {
    return <SetupGuide mode="schema" />;
  }

  if (!data.userEmail) {
    redirect("/login");
  }

  if (!data.currentMember) {
    return <PendingInviteScreen email={data.userEmail} />;
  }

  if (!data.currentMember.active) {
    return <PendingInviteScreen email={data.userEmail} inactive />;
  }

  return (
    <WorkspaceProvider initialData={data}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
