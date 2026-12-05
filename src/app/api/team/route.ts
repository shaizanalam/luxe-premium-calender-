import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import {
  canManageWorkspace,
  canViewTeamMember,
  redactMemberForPeer,
} from "@/lib/permissions";
import { parseJsonBody, pickAllowedFields, validateMemberFields } from "@/lib/validation";

const MEMBER_PATCH_KEYS = [
  "name",
  "email",
  "phone",
  "telegram_chat_id",
  "department",
  "role",
  "active",
] as const;

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx.member || !ctx.member.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  const [{ data: members, error }, { data: pushIds }] = await Promise.all([
    supabase
      .from("team_members")
      .select("*")
      .order("active", { ascending: false })
      .order("name", { ascending: true }),
    supabase.rpc("get_members_with_push"),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const pushSet = new Set<string>(Array.isArray(pushIds) ? pushIds : []);
  const enriched = (members ?? [])
    .filter((m) => canViewTeamMember(ctx.member, m))
    .map((m) =>
      redactMemberForPeer(ctx.member, {
        ...m,
        has_push: pushSet.has(m.id),
      })
    );

  return NextResponse.json({ members: enriched });
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can add team members." },
      { status: 403 }
    );
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const department = String(body.department ?? "Management");
  const role = String(body.role ?? "Team Member");
  const sendInvite = Boolean(body.sendInvite);

  const validationError = validateMemberFields({ name, email, department, role });
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  // Only Owners can assign the Owner role
  if (role === "Owner" && ctx.member?.role !== "Owner") {
    return NextResponse.json(
      { error: "Only an Owner can assign the Owner role." },
      { status: 403 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: member, error } = await supabase
    .from("team_members")
    .insert({
      name,
      email,
      phone: body.phone ? String(body.phone).trim() : null,
      telegram_chat_id: body.telegram_chat_id
        ? String(body.telegram_chat_id).trim()
        : null,
      department,
      role,
      active: body.active !== false,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  let inviteSent = false;
  let inviteWarning: string | null = null;
  if (sendInvite && isServiceRoleConfigured()) {
    try {
      const admin = createAdminSupabaseClient();
      const { error: invErr } = await admin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: name },
      });
      if (invErr) {
        inviteWarning = invErr.message;
      } else {
        inviteSent = true;
      }
    } catch (err) {
      inviteWarning =
        err instanceof Error ? err.message : "Invite dispatch failed";
    }
  }

  return NextResponse.json(
    { member, inviteSent, inviteWarning },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can update team members." },
      { status: 403 }
    );
  }

  const body = await parseJsonBody<{ id?: string;[key: string]: unknown }>(
    request
  );
  if (!body || !body.id) {
    return NextResponse.json({ error: "Member id required." }, { status: 400 });
  }

  if (body.role === "Owner" && ctx.member?.role !== "Owner") {
    return NextResponse.json(
      { error: "Only an Owner can promote a member to Owner." },
      { status: 403 }
    );
  }

  const patch = pickAllowedFields(body, MEMBER_PATCH_KEYS);
  if (typeof patch.email === "string") {
    patch.email = patch.email.trim().toLowerCase();
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { error: "No valid member fields supplied." },
      { status: 400 }
    );
  }
  const validationError = validateMemberFields(patch);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  if (ctx.member?.role !== "Owner") {
    const { data: existing } = await supabase
      .from("team_members")
      .select("role")
      .eq("id", body.id)
      .maybeSingle();
    if (existing?.role === "Owner") {
      return NextResponse.json(
        { error: "Only an Owner can modify an Owner account." },
        { status: 403 }
      );
    }
  }

  const { data: member, error } = await supabase
    .from("team_members")
    .update(patch)
    .eq("id", body.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ member });
}
