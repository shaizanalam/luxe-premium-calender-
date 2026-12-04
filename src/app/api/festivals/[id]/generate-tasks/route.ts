import { NextResponse } from "next/server";
import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { canManageWorkspace } from "@/lib/permissions";
import { generateTasksForFestival } from "@/lib/automation/daily-runner";
import { dispatchNotifications } from "@/lib/notifications/dispatcher";
import { getTodayIST } from "@/lib/date";
import type { Festival } from "@/lib/types";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ctx = await getAuthContext();
  if (!canManageWorkspace(ctx.member)) {
    return NextResponse.json(
      { error: "Only Owners and Managers can generate campaign tasks." },
      { status: 403 }
    );
  }

  const client = isServiceRoleConfigured()
    ? createAdminSupabaseClient()
    : await createServerSupabaseClient();

  const { data: festival, error: festErr } = await client
    .from("festivals")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (festErr || !festival) {
    return NextResponse.json({ error: "Festival not found." }, { status: 404 });
  }

  try {
    const result = await generateTasksForFestival(
      client,
      festival as Festival,
      ctx.member!.id
    );

    if (!result.skipped && isServiceRoleConfigured()) {
      const recipients = [
        ...(festival.assigned_team ? [festival.assigned_team] : []),
        ...(festival.assigned_member_ids ?? []),
      ];
      await dispatchNotifications(client, {
        recipientIds: recipients,
        type: "festival_prep",
        title: `${festival.festival_name} Campaign Checklist Ready`,
        body: `${result.createdCount} campaign tasks have been generated for ${festival.festival_name}.`,
        linkUrl: "/tasks",
        relatedFestivalId: festival.id,
        jobType: "festival_task_generation",
        targetId: festival.id,
      });
    } else if (!result.skipped) {
      await client.from("automation_logs").insert({
        run_date: getTodayIST(),
        job_type: "festival_task_generation",
        target_id: festival.id,
        channel: "database",
        status: "success",
        details: { createdCount: result.createdCount },
      });
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Task generation failed." },
      { status: 400 }
    );
  }
}
