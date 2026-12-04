import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { canManageWorkspace } from "@/lib/permissions";
import { parseJsonBody, pickAllowedFields, validateFestivalFields } from "@/lib/validation";

const FESTIVAL_PATCH_KEYS = [
  "festival_name",
  "festival_date",
  "prep_status",
  "assigned_team",
  "assigned_member_ids",
  "campaign_notes",
  "reminder_sent",
  "tasks_generated",
] as const;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can update festivals." },
      { status: 403 }
    );
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const patch = pickAllowedFields(body, FESTIVAL_PATCH_KEYS);
  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { error: "No valid festival fields supplied." },
      { status: 400 }
    );
  }

  const validationError = validateFestivalFields(patch);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { data: festival, error } = await supabase
    .from("festivals")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ festival });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can delete festivals." },
      { status: 403 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("festivals").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ deleted: true });
}
