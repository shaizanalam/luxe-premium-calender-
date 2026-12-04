import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import {
  canManageWorkspace,
  sanitizeMemberTaskPatch,
} from "@/lib/permissions";
import { getTodayIST } from "@/lib/date";
import { dispatchNotifications } from "@/lib/notifications/dispatcher";
import { parseJsonBody, pickAllowedFields, validateTaskFields } from "@/lib/validation";

const MANAGER_TASK_PATCH_KEYS = [
  "task_name",
  "assigned_to",
  "task_date",
  "deadline",
  "department",
  "priority",
  "status",
  "description",
  "related_festival",
  "completed_on",
] as const;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ctx = await getAuthContext();
  if (!ctx.member || !ctx.member.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Optional 1-click free nudge from Owner/Manager to task assignee
  if (body.action === "nudge") {
    if (!canManageWorkspace(ctx.member)) {
      return NextResponse.json(
        { error: "Only Owners and Managers can send task nudges." },
        { status: 403 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data: task } = await supabase
      .from("tasks")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!task || !task.assigned_to) {
      return NextResponse.json(
        { error: "Task has no assigned team member to nudge." },
        { status: 400 }
      );
    }

    const message =
      typeof body.message === "string" && body.message.trim()
        ? body.message.trim()
        : `Reminder from ${ctx.member.name}: please update "${task.task_name}".`;

    if (isServiceRoleConfigured()) {
      const admin = createAdminSupabaseClient();
      await dispatchNotifications(admin, {
        recipientIds: [task.assigned_to],
        type: "nudge",
        title: "Task Reminder",
        body: message,
        linkUrl: "/",
        relatedTaskId: task.id,
      });
    } else {
      await supabase.from("notifications").insert({
        recipient_id: task.assigned_to,
        type: "nudge",
        title: "Task Reminder",
        body: message,
        link_url: "/",
        related_task_id: task.id,
      });
    }

    return NextResponse.json({ nudged: true });
  }

  const sanitized = sanitizeMemberTaskPatch(ctx.member, body);
  if (!sanitized.ok) {
    return NextResponse.json({ error: sanitized.error }, { status: 403 });
  }

  const patch = pickAllowedFields(sanitized.patch, MANAGER_TASK_PATCH_KEYS);
  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { error: "No valid task fields supplied." },
      { status: 400 }
    );
  }
  const validationError = validateTaskFields(patch);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }
  if (patch.status === "Done" && patch.completed_on === undefined) {
    patch.completed_on = getTodayIST();
  } else if (patch.status && patch.status !== "Done") {
    patch.completed_on = null;
  }

  const supabase = await createServerSupabaseClient();
  const { data: task, error } = await supabase
    .from("tasks")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    const status = error.code === "42501" ? 403 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  if (!task) {
    return NextResponse.json(
      { error: "Task not found or permission denied." },
      { status: 403 }
    );
  }

  return NextResponse.json({ task });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can delete tasks." },
      { status: 403 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ deleted: true });
}
