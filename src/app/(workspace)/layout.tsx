import React from "react";
import { WorkspaceGate } from "@/components/workspace/WorkspaceGate";

export const dynamic = "force-dynamic";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <WorkspaceGate>{children}</WorkspaceGate>;
}
