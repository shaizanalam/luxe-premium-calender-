import { addDays } from "@/lib/date";
import type {
  Department,
  Festival,
  FestivalTaskTemplate,
  TaskPriority,
  TaskStatus,
} from "@/lib/types";

export interface AssigneeCandidate {
  id: string;
  department: Department;
  active: boolean;
}

export interface GeneratedFestivalTaskInsert {
  task_name: string;
  assigned_to: string | null;
  task_date: string;
  deadline: string;
  department: Department;
  priority: TaskPriority;
  status: TaskStatus;
  description: string | null;
  related_festival: string;
  created_by: string | null;
}

/**
 * Generates campaign tasks from templates relative to festival.festival_date.
 * Matches each step's department first against festival.assigned_member_ids,
 * then any active team member in that department, falling back to festival.assigned_team.
 */
export function buildCampaignTasksFromTemplates(
  festival: Pick<
    Festival,
    "id" | "festival_name" | "festival_date" | "assigned_team" | "assigned_member_ids"
  >,
  templates: FestivalTaskTemplate[],
  teamMembers: AssigneeCandidate[],
  createdBy: string | null = null
): GeneratedFestivalTaskInsert[] {
  const activeMembers = teamMembers.filter((m) => m.active);
  const festivalTeamSet = new Set(festival.assigned_member_ids ?? []);

  return templates
    .filter((t) => t.active)
    .sort((a, b) => b.days_before - a.days_before || a.sort_order - b.sort_order)
    .map((template) => {
      const scheduledDate = addDays(
        festival.festival_date,
        -template.days_before
      );

      const preferredMember =
        activeMembers.find(
          (m) =>
            festivalTeamSet.has(m.id) && m.department === template.department
        ) ??
        activeMembers.find((m) => m.department === template.department) ??
        null;

      const assignedTo =
        preferredMember?.id ?? festival.assigned_team ?? null;

      return {
        task_name: `${festival.festival_name}: ${template.task_name}`,
        assigned_to: assignedTo,
        task_date: scheduledDate,
        deadline: scheduledDate,
        department: template.department,
        priority: template.priority,
        status: "To Do" as const,
        description: template.description
          ? `${template.description} (Campaign: ${festival.festival_name})`
          : `Auto-generated campaign step for ${festival.festival_name}`,
        related_festival: festival.id,
        created_by: createdBy,
      };
    });
}
