export const DEPARTMENTS = [
  "Social Media",
  "Design",
  "Editing",
  "Marketing",
  "Sales",
  "Inventory",
  "Customer Support",
  "Management",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const MEMBER_ROLES = ["Owner", "Manager", "Team Member"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const TASK_PRIORITIES = ["Low", "Normal", "High", "Urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ["To Do", "In Progress", "Done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const PREP_STATUSES = [
  "Not Started",
  "Planning",
  "In Progress",
  "Ready",
] as const;
export type PrepStatus = (typeof PREP_STATUSES)[number];

export type NotificationType =
  | "task_assigned"
  | "festival_prep"
  | "overdue_digest"
  | "system_alert"
  | "nudge";

export interface TeamMember {
  id: string;
  auth_user_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  telegram_chat_id: string | null;
  department: Department;
  role: MemberRole;
  active: boolean;
  created_at: string;
  has_push?: boolean;
  avatar_url?: string | null;
}

export interface Festival {
  id: string;
  festival_name: string;
  festival_date: string; // YYYY-MM-DD
  prep_start_date: string; // YYYY-MM-DD (generated column: festival_date - 10)
  prep_status: PrepStatus;
  assigned_team: string | null;
  assigned_member_ids: string[];
  reminder_sent: boolean;
  tasks_generated: boolean;
  campaign_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  task_name: string;
  assigned_to: string | null;
  task_date: string; // YYYY-MM-DD
  deadline: string | null; // YYYY-MM-DD
  department: Department;
  priority: TaskPriority;
  status: TaskStatus;
  description: string | null;
  related_festival: string | null;
  completed_on: string | null; // YYYY-MM-DD
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FestivalTaskTemplate {
  id: string;
  days_before: number;
  task_name: string;
  department: Department;
  priority: TaskPriority;
  description: string | null;
  active: boolean;
  sort_order: number;
  created_at: string;
}

export interface AppNotification {
  id: string;
  recipient_id: string;
  type: NotificationType;
  title: string;
  body: string;
  link_url: string | null;
  related_task_id: string | null;
  related_festival_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AutomationLog {
  id: string;
  run_date: string;
  job_type:
    | "festival_10d_reminder"
    | "festival_task_generation"
    | "overdue_digest"
    | "task_assigned_alert";
  target_id: string | null;
  channel: string;
  status: "success" | "failed" | "skipped";
  details: Record<string, unknown>;
  error_message: string | null;
  created_at: string;
}

export type WorkspaceView =
  | "today"
  | "upcoming"
  | "calendar"
  | "person"
  | "department"
  | "in_progress"
  | "completed"
  | "overdue";
