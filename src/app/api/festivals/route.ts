import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { canManageWorkspace } from "@/lib/permissions";
import { parseJsonBody, validateFestivalFields } from "@/lib/validation";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.member || !ctx.member.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("festivals")
    .select("*")
    .order("festival_date", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ festivals: data });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can add festivals." },
      { status: 403 }
    );
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const festivalName = String(body.festival_name ?? "").trim();
  const festivalDate = String(body.festival_date ?? "").trim();
  const prepStatus = String(body.prep_status ?? "Not Started");

  const validationError = validateFestivalFields({
    festival_name: festivalName,
    festival_date: festivalDate,
    prep_status: prepStatus,
  });
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { data: festival, error } = await supabase
    .from("festivals")
    .insert({
      festival_name: festivalName,
      festival_date: festivalDate,
      prep_status: prepStatus,
      assigned_team: body.assigned_team ? String(body.assigned_team) : null,
      assigned_member_ids: Array.isArray(body.assigned_member_ids)
        ? body.assigned_member_ids.map(String)
        : [],
      campaign_notes: body.campaign_notes ? String(body.campaign_notes) : null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ festival }, { status: 201 });
}
