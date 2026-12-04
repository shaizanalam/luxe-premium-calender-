import type { SupabaseClient } from "@supabase/supabase-js";
import { getTodayIST, isTaskOverdue } from "@/lib/date";
import { buildCampaignTasksFromTemplates } from "@/lib/automation/festival-tasks";
import { dispatchNotifications } from "@/lib/notifications/dispatcher";
import type {
  Festival,
  FestivalTaskTemplate,
  Task,
  TeamMember,
} from "@/lib/types";

export interface DailyAutomationSummary {
  runDate: string;
  festivalsTriggered: number;
  festivalTasksGenerated: number;
  overdueTasksCount: number;
  overdueDigestSent: boolean;
  errors: string[];
}

export async function generateTasksForFestival(
  supabaseAdmin: SupabaseClient,
  festival: Festival,
  createdBy: string | null = null
): Promise<{ createdCount: number; skipped: boolean }> {
  if (festival.tasks_generated) {
    return { createdCount: 0, skipped: true };
  }

  // Atomic claim prevents duplicate 7-step generation under concurrent clicks/cron runs
  const { data: claimed, error: claimErr } = await supabaseAdmin
    .from("festivals")
    .update({
      tasks_generated: true,
      prep_status:
        festival.prep_status === "Not Started"
          ? "Planning"
          : festival.prep_status,
    })
    .eq("id", festival.id)
    .eq("tasks_generated", false)
    .select("id")
    .maybeSingle();

  if (claimErr) {
    throw new Error(`Failed claiming festival task generation: ${claimErr.message}`);
  }
  if (!claimed) {
    return { createdCount: 0, skipped: true };
  }

  const [{ data: templates }, { data: members }] = await Promise.all([
    supabaseAdmin
      .from("festival_task_templates")
      .select("*")
      .eq("active", true)
      .order("sort_order", { ascending: true }),
    supabaseAdmin.from("team_members").select("id, department, active"),
  ]);

  const tasksToInsert = buildCampaignTasksFromTemplates(
    festival,
    (templates as FestivalTaskTemplate[] | null) ?? [],
    (members as Pick<TeamMember, "id" | "department" | "active">[] | null) ?? [],
    createdBy
  );

  if (tasksToInsert.length > 0) {
    const { error: insertErr } = await supabaseAdmin
      .from("tasks")
      .insert(tasksToInsert);

    if (insertErr) {
      await supabaseAdmin
        .from("festivals")
        .update({ tasks_generated: false })
        .eq("id", festival.id);
      throw new Error(`Failed inserting festival tasks: ${insertErr.message}`);
    }
  }

  return { createdCount: tasksToInsert.length, skipped: false };
}

export async function runDailyAutomation(
  supabaseAdmin: SupabaseClient,
  now: Date = new Date()
): Promise<DailyAutomationSummary> {
  const today = getTodayIST(now);
  const summary: DailyAutomationSummary = {
    runDate: today,
    festivalsTriggered: 0,
    festivalTasksGenerated: 0,
    overdueTasksCount: 0,
    overdueDigestSent: false,
    errors: [],
  };

  // Load active team members (Owners & Managers receive digests/alerts)
  const { data: activeMembers, error: memberErr } = await supabaseAdmin
    .from("team_members")
    .select("*")
    .eq("active", true);

  if (memberErr) {
    summary.errors.push(`Member lookup failed: ${memberErr.message}`);
    return summary;
  }

  const members = (activeMembers as TeamMember[]) ?? [];
  const leaderIds = members
    .filter((m) => m.role === "Owner" || m.role === "Manager")
    .map((m) => m.id);

  // 1. 10-Day Festival Preparation Reminders + 7-Step Task Generation
  const { data: dueFestivals, error: festErr } = await supabaseAdmin
    .from("festivals")
    .select("*")
    .eq("prep_start_date", today)
    .eq("reminder_sent", false);

  if (festErr) {
    summary.errors.push(`Festival query failed: ${festErr.message}`);
  } else {
    for (const festival of (dueFestivals as Festival[]) ?? []) {
      try {
        // Generate 7-step campaign checklist if not already generated
        if (!festival.tasks_generated) {
          const gen = await generateTasksForFestival(supabaseAdmin, festival);
          summary.festivalTasksGenerated += gen.createdCount;

          await supabaseAdmin.from("automation_logs").insert({
            run_date: today,
            job_type: "festival_task_generation",
            target_id: festival.id,
            channel: "database",
            status: gen.skipped ? "skipped" : "success",
            details: {
              festivalName: festival.festival_name,
              createdCount: gen.createdCount,
            },
          });
        }

        const recipientIds = [
          ...leaderIds,
          ...(festival.assigned_team ? [festival.assigned_team] : []),
          ...(festival.assigned_member_ids ?? []),
        ];

        const dispatchRes = await dispatchNotifications(supabaseAdmin, {
          recipientIds,
          type: "festival_prep",
          title: `${festival.festival_name} Prep Starts Today`,
          body: `${festival.festival_name} preparation starts today (10 days until ${festival.festival_date}). Please review the campaign plan and assigned tasks in Luxe Calendar.`,
          linkUrl: "/festivals",
          relatedFestivalId: festival.id,
          jobType: "festival_10d_reminder",
          targetId: festival.id,
          broadcastWebhook: true,
          sendEmailDigest: true,
        });

        if (dispatchRes.inAppSent > 0 || dispatchRes.errors.length === 0) {
          await supabaseAdmin
            .from("festivals")
            .update({ reminder_sent: true })
            .eq("id", festival.id);
          summary.festivalsTriggered += 1;
        } else {
          summary.errors.push(...dispatchRes.errors);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        summary.errors.push(
          `Festival ${festival.festival_name} failed: ${message}`
        );

        await supabaseAdmin.from("automation_logs").insert({
          run_date: today,
          job_type: "festival_10d_reminder",
          target_id: festival.id,
          channel: "system",
          status: "failed",
          details: { festivalName: festival.festival_name },
          error_message: message,
        });
      }
    }
  }

  // 2. Daily Overdue Task Digest (Prevent duplicates for the same runDate)
  const { data: openTasks, error: tasksErr } = await supabaseAdmin
    .from("tasks")
    .select("*")
    .neq("status", "Done");

  if (tasksErr) {
    summary.errors.push(`Task query failed: ${tasksErr.message}`);
    return summary;
  }

  const overdueTasks = ((openTasks as Task[]) ?? []).filter((t) =>
    isTaskOverdue(t, today)
  );
  summary.overdueTasksCount = overdueTasks.length;

  if (overdueTasks.length > 0 && leaderIds.length > 0) {
    const { data: existingDigest } = await supabaseAdmin
      .from("automation_logs")
      .select("id")
      .eq("job_type", "overdue_digest")
      .eq("run_date", today)
      .eq("status", "success")
      .limit(1);

    if (!existingDigest || existingDigest.length === 0) {
      const sampleNames = overdueTasks
        .slice(0, 3)
        .map((t) => t.task_name)
        .join(", ");
      const extraCount =
        overdueTasks.length > 3 ? ` +${overdueTasks.length - 3} more` : "";

      const digestRes = await dispatchNotifications(supabaseAdmin, {
        recipientIds: leaderIds,
        type: "overdue_digest",
        title: `${overdueTasks.length} Overdue Task${
          overdueTasks.length === 1 ? "" : "s"
        } Need Attention`,
        body: `Daily Overdue Digest: ${sampleNames}${extraCount}. Review in Luxe Calendar.`,
        linkUrl: "/tasks?view=overdue",
        jobType: "overdue_digest",
        broadcastWebhook: true,
        sendEmailDigest: true,
      });

      summary.overdueDigestSent = digestRes.inAppSent > 0;
      if (digestRes.errors.length > 0) {
        summary.errors.push(...digestRes.errors);
      }

      // Also notify each assignee with overdue work directly (in-app + Web Push)
      const byAssignee = new Map<string, Task[]>();
      for (const t of overdueTasks) {
        if (!t.assigned_to) continue;
        const arr = byAssignee.get(t.assigned_to) ?? [];
        arr.push(t);
        byAssignee.set(t.assigned_to, arr);
      }

      await Promise.allSettled(
        Array.from(byAssignee.entries())
          .filter(([memberId]) => !leaderIds.includes(memberId))
          .map(([memberId, memberTasks]) =>
            dispatchNotifications(supabaseAdmin, {
              recipientIds: [memberId],
              type: "overdue_digest",
              title: `You have ${memberTasks.length} overdue task${
                memberTasks.length === 1 ? "" : "s"
              }`,
              body: memberTasks.map((t) => t.task_name).slice(0, 3).join(", "),
              linkUrl: "/tasks?view=overdue",
            })
          )
      );
    }
  }

  return summary;
}
