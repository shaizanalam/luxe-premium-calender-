import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { canManageWorkspace, canViewTask } from "@/lib/permissions";
import { dispatchNotifications } from "@/lib/notifications/dispatcher";
import { getTodayIST } from "@/lib/date";
import { parseJsonBody, validateTaskFields } from "@/lib/validation";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.member || !ctx.member.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  let query = supabase
    .from("tasks")
    .select("*")
    .order("task_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (!canManageWorkspace(ctx.member)) {
    query = query.or(
      `department.eq.${ctx.member.department},assigned_to.eq.${ctx.member.id}`
    );
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const scopedTasks = (data ?? []).filter((t) => canViewTask(ctx.member, t));
  return NextResponse.json({ tasks: scopedTasks });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can create tasks." },
      { status: 403 }
    );
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const taskName = String(body.task_name ?? "").trim();
  const taskDate = String(body.task_date ?? getTodayIST());
  const department = String(body.department ?? "Management");
  const status = String(body.status ?? "To Do");
  const priority = String(body.priority ?? "Normal");
  const deadline = body.deadline ? String(body.deadline) : null;

  const validationError = validateTaskFields({
    task_name: taskName,
    task_date: taskDate,
    deadline,
    department,
    priority,
    status,
  });
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const completedOn =
    status === "Done" ? String(body.completed_on ?? getTodayIST()) : null;

  const insertPayload = {
    task_name: taskName,
    assigned_to: body.assigned_to ? String(body.assigned_to) : null,
    task_date: taskDate,
    deadline,
    department,
    priority,
    status,
    description: body.description ? String(body.description) : null,
    related_festival: body.related_festival
      ? String(body.related_festival)
      : null,
    completed_on: completedOn,
    created_by: ctx.member!.id,
  };

  const supabase = await createServerSupabaseClient();
  const { data: task, error } = await supabase
    .from("tasks")
    .insert(insertPayload)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Instant free notification to the assigned team member
  if (task.assigned_to && isServiceRoleConfigured()) {
    try {
      const admin = createAdminSupabaseClient();
      await dispatchNotifications(admin, {
        recipientIds: [task.assigned_to],
        type: "task_assigned",
        title: "New Task Assigned",
        body: `${task.task_name} (${task.department}) — scheduled for ${task.task_date}.`,
        linkUrl: "/",
        relatedTaskId: task.id,
        relatedFestivalId: task.related_festival,
        jobType: "task_assigned_alert",
        targetId: task.id,
      });
    } catch {
      // Do not fail task creation if notification channel warns
    }
  }

  return NextResponse.json({ task }, { status: 201 });
}
