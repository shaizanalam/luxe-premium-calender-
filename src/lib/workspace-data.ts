import { createServerSupabaseClient, getAuthContext } from "@/lib/supabase/server";
import { canManageWorkspace } from "@/lib/permissions";
import { getTodayIST } from "@/lib/date";
import type {
  AppNotification,
  AutomationLog,
  Festival,
  FestivalTaskTemplate,
  Task,
  TeamMember,
} from "@/lib/types";

export interface WorkspaceBootstrapData {
  configured: boolean;
  schemaReady?: boolean;
  userEmail: string | null;
  currentMember: TeamMember | null;
  todayIST: string;
  tasks: Task[];
  festivals: Festival[];
  members: TeamMember[];
  templates: FestivalTaskTemplate[];
  notifications: AppNotification[];
  logs: AutomationLog[];
  vapidPublicKey: string | null;
  channelsStatus: {
    inApp: boolean;
    webPush: boolean;
    telegram: boolean;
    webhook: boolean;
    resend: boolean;
  };
}

export async function loadWorkspaceData(): Promise<WorkspaceBootstrapData> {
  const ctx = await getAuthContext();
  const todayIST = getTodayIST();
  const channelsStatus = {
    inApp: true,
    webPush: Boolean(
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
    ),
    telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    webhook: Boolean(process.env.TEAM_WEBHOOK_URL),
    resend: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL),
  };

  if (!ctx.configured || !ctx.schemaReady || !ctx.userId || !ctx.member || !ctx.member.active) {
    return {
      configured: ctx.configured,
      schemaReady: ctx.schemaReady,
      userEmail: ctx.userEmail,
      currentMember: ctx.member,
      todayIST,
      tasks: [],
      festivals: [],
      members: [],
      templates: [],
      notifications: [],
      logs: [],
      vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null,
      channelsStatus,
    };
  }

  const supabase = await createServerSupabaseClient();
  const isLeader = canManageWorkspace(ctx.member);

  const [
    { data: tasks },
    { data: festivals },
    { data: members },
    { data: pushIds },
    { data: templates },
    { data: notifications },
    logsRes,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .order("task_date", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("festivals")
      .select("*")
      .order("festival_date", { ascending: true }),
    supabase
      .from("team_members")
      .select("*")
      .order("active", { ascending: false })
      .order("name", { ascending: true }),
    supabase.rpc("get_members_with_push"),
    supabase
      .from("festival_task_templates")
      .select("*")
      .order("days_before", { ascending: false })
      .order("sort_order", { ascending: true }),
    supabase
      .from("notifications")
      .select("*")
      .eq("recipient_id", ctx.member.id)
      .order("created_at", { ascending: false })
      .limit(40),
    isLeader
      ? supabase
          .from("automation_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(40)
      : Promise.resolve({ data: [] }),
  ]);

  const pushSet = new Set<string>(Array.isArray(pushIds) ? pushIds : []);
  const enrichedMembers = ((members as TeamMember[]) ?? []).map((m) => ({
    ...m,
    has_push: pushSet.has(m.id),
  }));

  return {
    configured: true,
    schemaReady: true,
    userEmail: ctx.userEmail,
    currentMember: ctx.member,
    todayIST,
    tasks: (tasks as Task[]) ?? [],
    festivals: (festivals as Festival[]) ?? [],
    members: enrichedMembers,
    templates: (templates as FestivalTaskTemplate[]) ?? [],
    notifications: (notifications as AppNotification[]) ?? [],
    logs: ((logsRes?.data as AutomationLog[]) ?? []),
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null,
    channelsStatus,
  };
}
