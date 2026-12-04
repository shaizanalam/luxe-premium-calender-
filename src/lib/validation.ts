import {
  DEPARTMENTS,
  MEMBER_ROLES,
  PREP_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/lib/types";

export async function parseJsonBody<
  T extends Record<string, unknown> = Record<string, unknown>,
>(request: Request): Promise<T | null> {
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function pickAllowedFields(
  input: Record<string, unknown>,
  allowedKeys: readonly string[]
): Record<string, unknown> {
  const allowedSet = new Set(allowedKeys);
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (allowedSet.has(key) && value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

export function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[]
): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

export function validateTaskFields(patch: Record<string, unknown>): string | null {
  if (patch.task_name !== undefined && !String(patch.task_name).trim()) {
    return "Task name cannot be empty.";
  }
  if (patch.task_date !== undefined && !isValidIsoDate(patch.task_date)) {
    return "Valid scheduled date (YYYY-MM-DD) is required.";
  }
  if (
    patch.deadline !== undefined &&
    patch.deadline !== null &&
    patch.deadline !== "" &&
    !isValidIsoDate(patch.deadline)
  ) {
    return "Deadline must be a valid YYYY-MM-DD date.";
  }
  if (patch.department !== undefined && !isOneOf(patch.department, DEPARTMENTS)) {
    return "Invalid department.";
  }
  if (patch.priority !== undefined && !isOneOf(patch.priority, TASK_PRIORITIES)) {
    return "Invalid priority.";
  }
  if (patch.status !== undefined && !isOneOf(patch.status, TASK_STATUSES)) {
    return "Invalid status.";
  }
  return null;
}

export function validateFestivalFields(patch: Record<string, unknown>): string | null {
  if (patch.festival_name !== undefined && !String(patch.festival_name).trim()) {
    return "Festival name cannot be empty.";
  }
  if (patch.festival_date !== undefined && !isValidIsoDate(patch.festival_date)) {
    return "Valid festival date (YYYY-MM-DD) is required.";
  }
  if (patch.prep_status !== undefined && !isOneOf(patch.prep_status, PREP_STATUSES)) {
    return "Invalid preparation status.";
  }
  return null;
}

export function validateMemberFields(patch: Record<string, unknown>): string | null {
  if (patch.name !== undefined && !String(patch.name).trim()) {
    return "Member name cannot be empty.";
  }
  if (patch.email !== undefined && !String(patch.email).includes("@")) {
    return "Valid email is required.";
  }
  if (patch.department !== undefined && !isOneOf(patch.department, DEPARTMENTS)) {
    return "Invalid department.";
  }
  if (patch.role !== undefined && !isOneOf(patch.role, MEMBER_ROLES)) {
    return "Invalid role.";
  }
  return null;
}
