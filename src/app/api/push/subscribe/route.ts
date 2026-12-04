import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { parseJsonBody } from "@/lib/validation";

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx.member || !ctx.member.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await parseJsonBody<{
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  }>(request);

  if (!body?.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
    return NextResponse.json(
      { error: "Invalid Web Push subscription payload." },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      member_id: ctx.member.id,
      endpoint: body.endpoint,
      p256dh: body.keys.p256dh,
      auth: body.keys.auth,
      user_agent: request.headers.get("user-agent") ?? null,
    },
    { onConflict: "endpoint" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ subscribed: true });
}

export async function DELETE(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx.member || !ctx.member.active) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await parseJsonBody<{ endpoint?: string }>(request);
  if (!body?.endpoint) {
    return NextResponse.json({ error: "Endpoint required." }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", body.endpoint)
    .eq("member_id", ctx.member.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ removed: true });
}
