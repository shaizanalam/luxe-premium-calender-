import type { MemberRole, Task, TeamMember } from "@/lib/types";

export function isManagerOrOwner(role: MemberRole | null | undefined): boolean {
  return role === "Owner" || role === "Manager";
}

export function canManageWorkspace(member: TeamMember | null | undefined): boolean {
  return Boolean(member && member.active && isManagerOrOwner(member.role));
}

export function canUpdateTaskStatus(
  member: TeamMember | null | undefined,
  task: Pick<Task, "assigned_to">
): boolean {
  if (!member || !member.active) return false;
  if (isManagerOrOwner(member.role)) return true;
  return task.assigned_to === member.id;
}

export function canEditTaskDetails(member: TeamMember | null | undefined): boolean {
  return canManageWorkspace(member);
}

/**
 * Strips disallowed fields when a Team Member updates their own task.
 */
export function sanitizeMemberTaskPatch(
  member: TeamMember,
  payload: Record<string, unknown>
): { ok: true; patch: Record<string, unknown> } | { ok: false; error: string } {
  if (!member.active) {
    return { ok: false, error: "Inactive account cannot update tasks." };
  }

  if (isManagerOrOwner(member.role)) {
    return { ok: true, patch: payload };
  }

  const allowedKeys = new Set(["status", "completed_on"]);
  const disallowed = Object.keys(payload).filter((k) => !allowedKeys.has(k));
  if (disallowed.length > 0) {
    return {
      ok: false,
      error: `Team members can only update task status (${disallowed.join(", ")} restricted).`,
    };
  }

  return {
    ok: true,
    patch: {
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.completed_on !== undefined
        ? { completed_on: payload.completed_on }
        : {}),
    },
  };
}
