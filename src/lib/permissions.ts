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
 * Team Members can only view tasks in their own department or directly assigned to them.
 * Owners and Managers can view all tasks.
 */
export function canViewTask(
  member: TeamMember | null | undefined,
  task: Pick<Task, "department" | "assigned_to">
): boolean {
  if (!member || !member.active) return false;
  if (isManagerOrOwner(member.role)) return true;
  return task.department === member.department || task.assigned_to === member.id;
}

/**
 * Team Members can only view colleagues in their own department.
 * Owners and Managers can view all team members.
 */
export function canViewTeamMember(
  viewer: TeamMember | null | undefined,
  target: Pick<TeamMember, "id" | "department">
): boolean {
  if (!viewer || !viewer.active) return false;
  if (isManagerOrOwner(viewer.role)) return true;
  return target.department === viewer.department || target.id === viewer.id;
}

export function redactMemberForPeer(
  viewer: TeamMember | null | undefined,
  target: TeamMember
): TeamMember {
  if (viewer && isManagerOrOwner(viewer.role)) return target;
  return {
    ...target,
    telegram_chat_id: null,
  };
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
