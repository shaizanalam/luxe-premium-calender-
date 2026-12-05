import {
  checkSchemaReady,
  createServerSupabaseClient,
  getServerAuthSession,
} from "@/lib/supabase/server";
import {
  canManageWorkspace,
  canViewTask,
  canViewTeamMember,
  redactMemberForPeer,
} from "@/lib/permissions";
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
  const session = await getServerAuthSession();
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

  if (!session.configured) {
    return {
      configured: false,
      schemaReady: false,
      userEmail: null,
      currentMember: null,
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

  if (!session.userId) {
    const schemaReady = await checkSchemaReady();
    return {
      configured: true,
      schemaReady,
      userEmail: session.userEmail,
      currentMember: null,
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

  // Execute all workspace reads in one parallel batch; Postgres RLS scopes private tables cleanly
  const [
    { data: tasks },
    { data: festivals },
    { data: members, error: membersError },
    { data: pushIds },
    { data: templates },
    { data: notifications },
    { data: logs },
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .order("task_date", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(250),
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
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("automation_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  const missingSchema = Boolean(
    membersError &&
      (membersError.code === "PGRST205" || membersError.code === "42P01")
  );

  if (missingSchema) {
    return {
      configured: true,
      schemaReady: false,
      userEmail: session.userEmail,
      currentMember: null,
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

  const pushSet = new Set<string>(Array.isArray(pushIds) ? pushIds : []);
  const enrichedMembers = ((members as TeamMember[]) ?? []).map((m) => ({
    ...m,
    has_push: pushSet.has(m.id),
    avatar_url:
      m.avatar_url ??
      (m.auth_user_id === session.userId ? session.avatarUrl : null),
  }));

  const currentMember =
    enrichedMembers.find((m) => m.auth_user_id === session.userId) ?? null;

  if (!currentMember || !currentMember.active) {
    return {
      configured: true,
      schemaReady: true,
      userEmail: session.userEmail,
      currentMember,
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

  const isLeader = canManageWorkspace(currentMember);
  const allTasks = (tasks as Task[]) ?? [];
  const allFestivals = (festivals as Festival[]) ?? [];

  const scopedTasks = isLeader
    ? allTasks
    : allTasks.filter((t) => canViewTask(currentMember, t));

  const scopedMembers = isLeader
    ? enrichedMembers
    : enrichedMembers
        .filter((m) => canViewTeamMember(currentMember, m))
        .map((m) => redactMemberForPeer(currentMember, m));

  const visibleMemberIds = new Set(scopedMembers.map((m) => m.id));
  const scopedFestivals = isLeader
    ? allFestivals
    : allFestivals.map((f) => ({
        ...f,
        campaign_notes: null,
        assigned_member_ids: (f.assigned_member_ids ?? []).filter((id) =>
          visibleMemberIds.has(id)
        ),
      }));

  return {
    configured: true,
    schemaReady: true,
    userEmail: session.userEmail,
    currentMember,
    todayIST,
    tasks: scopedTasks,
    festivals: scopedFestivals,
    members: scopedMembers,
    templates: isLeader ? ((templates as FestivalTaskTemplate[]) ?? []) : [],
    notifications: ((notifications as AppNotification[]) ?? []).filter(
      (n) => n.recipient_id === currentMember.id
    ),
    logs: isLeader ? ((logs as AutomationLog[]) ?? []) : [],
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null,
    channelsStatus: isLeader
      ? channelsStatus
      : {
          inApp: channelsStatus.inApp,
          webPush: channelsStatus.webPush,
          telegram: false,
          webhook: false,
          resend: false,
        },
  };
}
