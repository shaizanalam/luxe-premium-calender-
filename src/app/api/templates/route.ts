import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { canManageWorkspace } from "@/lib/permissions";
import { parseJsonBody, pickAllowedFields, validateTaskFields } from "@/lib/validation";

const TEMPLATE_PATCH_KEYS = [
  "days_before",
  "task_name",
  "department",
  "priority",
  "description",
  "active",
  "sort_order",
] as const;

export async function GET() {
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can view campaign templates." },
      { status: 403 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("festival_task_templates")
    .select("*")
    .order("days_before", { ascending: false })
    .order("sort_order", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ templates: data });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can modify campaign templates." },
      { status: 403 }
    );
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const taskName = String(body.task_name ?? "").trim();
  const department = String(body.department ?? "Marketing");
  const priority = String(body.priority ?? "High");
  const validationError = validateTaskFields({
    task_name: taskName,
    department,
    priority,
  });
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("festival_task_templates")
    .insert({
      days_before: Number(body.days_before ?? 0),
      task_name: taskName,
      department,
      priority,
      description: body.description ? String(body.description) : null,
      active: body.active !== false,
      sort_order: Number(body.sort_order ?? 10),
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ template: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await parseJsonBody<{ id?: string; [key: string]: unknown }>(
    request
  );
  if (!body || !body.id) {
    return NextResponse.json({ error: "Template id required." }, { status: 400 });
  }

  const patch = pickAllowedFields(body, TEMPLATE_PATCH_KEYS);
  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { error: "No valid template fields supplied." },
      { status: 400 }
    );
  }
  const validationError = validateTaskFields(patch);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("festival_task_templates")
    .update(patch)
    .eq("id", body.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ template: data });
}
