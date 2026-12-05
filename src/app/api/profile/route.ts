import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { parseJsonBody } from "@/lib/validation";
import { AVATAR_PATHS } from "@/lib/avatars";

export async function PATCH(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx.member || !ctx.member.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await parseJsonBody<{ avatar_url?: string }>(request);
  const avatarUrl = typeof body?.avatar_url === "string" ? body.avatar_url : "";

  if (!AVATAR_PATHS.has(avatarUrl)) {
    return NextResponse.json(
      { error: "Invalid avatar selection." },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.updateUser({
    data: { avatar_url: avatarUrl },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ avatar_url: avatarUrl });
}
