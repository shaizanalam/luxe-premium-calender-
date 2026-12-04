import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { canManageWorkspace } from "@/lib/permissions";
import { runDailyAutomation } from "@/lib/automation/daily-runner";

/**
 * Vercel Cron Handler (Daily 8:00 AM IST / 02:30 UTC)
 */
export async function GET(request: Request) {
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized cron" }, { status: 401 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is required for cron runs." },
      { status: 500 }
    );
  }

  const admin = createAdminSupabaseClient();
  const summary = await runDailyAutomation(admin);
  return NextResponse.json({ ok: true, summary });
}

/**
 * Manual trigger from /automation Console (Owner/Manager only)
 */
export async function POST() {
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can manually trigger automation." },
      { status: 403 }
    );
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      {
        error:
          "SUPABASE_SERVICE_ROLE_KEY is missing in .env.local — add it to dispatch automated alerts.",
      },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  const summary = await runDailyAutomation(admin);
  return NextResponse.json({ ok: true, summary });
}
