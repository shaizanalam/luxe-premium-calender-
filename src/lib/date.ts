import type { Task } from "@/lib/types";

export const APP_TIMEZONE =
  process.env.NEXT_PUBLIC_APP_TIMEZONE || "Asia/Kolkata";

/**
 * Returns YYYY-MM-DD for a given Date in the business timezone (Asia/Kolkata).
 */
export function formatDateInTZ(
  date: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function getTodayIST(now: Date = new Date()): string {
  return formatDateInTZ(now, APP_TIMEZONE);
}

/**
 * Adds whole calendar days to a YYYY-MM-DD date string safely in UTC.
 */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d + days);
  return new Date(utc).toISOString().slice(0, 10);
}

/**
 * Difference in calendar days: (toDateStr - fromDateStr).
 */
export function diffDays(fromDateStr: string, toDateStr: string): number {
  const [fy, fm, fd] = fromDateStr.split("-").map(Number);
  const [ty, tm, td] = toDateStr.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function getPrepStartDate(festivalDate: string): string {
  return addDays(festivalDate, -10);
}

/**
 * Mirrors PDF overdue rule: deadline (or task_date when deadline is unset) is before today AND status is not Done.
 */
export function isTaskOverdue(
  task: Pick<Task, "deadline" | "task_date" | "status">,
  today: string
): boolean {
  if (task.status === "Done") return false;
  const effectiveDue = task.deadline ?? task.task_date;
  return effectiveDue < today;
}

export function isTaskUpcoming7Days(
  task: Pick<Task, "task_date">,
  today: string
): boolean {
  const end = addDays(today, 7);
  return task.task_date >= today && task.task_date <= end;
}

export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function getMonthGridDays(year: number, monthIndex0: number): string[] {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  const startWeekday = firstDay.getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = (startWeekday + 6) % 7; // Start grid on Monday
  const gridStartUtc = Date.UTC(year, monthIndex0, 1 - mondayOffset);

  const days: string[] = [];
  for (let i = 0; i < 42; i++) {
    days.push(new Date(gridStartUtc + i * 86_400_000).toISOString().slice(0, 10));
  }
  return days;
}

export type ScheduleGroupKey =
  | "Overdue"
  | "Today"
  | "Tomorrow"
  | "This week"
  | "Later"
  | "Earlier";

export function getScheduleGroup(
  dateStr: string,
  today: string,
  allowOverdue: boolean = true
): ScheduleGroupKey {
  const delta = diffDays(today, dateStr);
  if (delta < 0) return allowOverdue ? "Overdue" : "Earlier";
  if (delta === 0) return "Today";
  if (delta === 1) return "Tomorrow";
  if (delta <= 6) return "This week";
  return "Later";
}
