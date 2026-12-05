import { describe, it, expect } from "vitest";
import {
  addDays,
  diffDays,
  formatDateInTZ,
  getMonthGridDays,
  getPrepStartDate,
  isTaskOverdue,
  isTaskUpcoming7Days,
} from "@/lib/date";
import {
  canUpdateTaskStatus,
  canViewTask,
  canViewTeamMember,
  redactMemberForPeer,
  sanitizeMemberTaskPatch,
} from "@/lib/permissions";
import type { TeamMember } from "@/lib/types";

const memberA: TeamMember = {
  id: "m-a",
  auth_user_id: "u-a",
  name: "Aarav",
  email: "aarav@luxepremium.in",
  phone: null,
  telegram_chat_id: null,
  department: "Social Media",
  role: "Team Member",
  active: true,
  created_at: "2026-12-01T00:00:00Z",
};

const managerB: TeamMember = {
  ...memberA,
  id: "m-mgr",
  auth_user_id: "u-mgr",
  name: "Nisha",
  email: "manager@luxepremium.in",
  department: "Marketing",
  role: "Manager",
};

describe("IST date and overdue calculations", () => {
  it("formats date accurately in Asia/Kolkata", () => {
    // 2026-12-03 20:00 UTC is 2026-12-04 01:30 IST
    const d = new Date("2026-12-03T20:00:00.000Z");
    expect(formatDateInTZ(d, "Asia/Kolkata")).toBe("2026-12-04");
  });

  it("computes prep start date as exactly 10 days before festival", () => {
    expect(getPrepStartDate("2026-12-13")).toBe("2026-12-03");
    expect(addDays("2026-12-03", 10)).toBe("2026-12-13");
    expect(diffDays("2026-12-03", "2026-12-13")).toBe(10);
  });

  it("evaluates overdue status using deadline fallback to task_date", () => {
    const today = "2026-12-03";
    expect(
      isTaskOverdue({ deadline: "2026-12-02", task_date: "2026-12-01", status: "To Do" }, today)
    ).toBe(true);
    expect(
      isTaskOverdue({ deadline: "2026-12-02", task_date: "2026-12-01", status: "Done" }, today)
    ).toBe(false);
    expect(
      isTaskOverdue({ deadline: null, task_date: "2026-12-02", status: "In Progress" }, today)
    ).toBe(true);
    expect(
      isTaskOverdue({ deadline: "2026-12-03", task_date: "2026-12-01", status: "To Do" }, today)
    ).toBe(false);
  });

  it("evaluates upcoming 7-day window inclusively", () => {
    const today = "2026-12-03";
    expect(isTaskUpcoming7Days({ task_date: "2026-12-03" }, today)).toBe(true);
    expect(isTaskUpcoming7Days({ task_date: "2026-12-10" }, today)).toBe(true);
    expect(isTaskUpcoming7Days({ task_date: "2026-12-11" }, today)).toBe(false);
    expect(isTaskUpcoming7Days({ task_date: "2026-12-02" }, today)).toBe(false);
  });

  it("builds a 42-day Monday-first calendar grid", () => {
    const grid = getMonthGridDays(2026, 11); // Dec 2026
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-11-30"); // Dec 1 2026 is Tuesday -> Monday is Nov 30
  });
});

describe("Role permissions and member task update guard", () => {
  it("allows Team Member to update only their own tasks", () => {
    expect(canUpdateTaskStatus(memberA, { assigned_to: "m-a" })).toBe(true);
    expect(canUpdateTaskStatus(memberA, { assigned_to: "m-other" })).toBe(false);
    expect(canUpdateTaskStatus(managerB, { assigned_to: "m-other" })).toBe(true);
  });

  it("rejects disallowed field updates from Team Member", () => {
    const allowed = sanitizeMemberTaskPatch(memberA, { status: "Done" });
    expect(allowed.ok).toBe(true);

    const disallowed = sanitizeMemberTaskPatch(memberA, {
      status: "Done",
      deadline: "2026-12-20",
    });
    expect(disallowed.ok).toBe(false);
  });

  it("allows Managers to update all task fields", () => {
    const res = sanitizeMemberTaskPatch(managerB, {
      status: "In Progress",
      deadline: "2026-12-20",
      priority: "Urgent",
    });
    expect(res.ok).toBe(true);
  });

  it("isolates Team Members to their own department tasks and colleagues", () => {
    expect(
      canViewTask(memberA, { department: "Social Media", assigned_to: "m-other" })
    ).toBe(true);
    expect(
      canViewTask(memberA, { department: "Management", assigned_to: "m-a" })
    ).toBe(true);
    expect(
      canViewTask(memberA, { department: "Management", assigned_to: "m-other" })
    ).toBe(false);
    expect(
      canViewTask(managerB, { department: "Inventory", assigned_to: "m-other" })
    ).toBe(true);

    expect(
      canViewTeamMember(memberA, { id: "m-peer", department: "Social Media" })
    ).toBe(true);
    expect(
      canViewTeamMember(memberA, { id: "m-owner", department: "Management" })
    ).toBe(false);
    expect(
      canViewTeamMember(managerB, { id: "m-owner", department: "Management" })
    ).toBe(true);

    const peerWithTelegram = { ...memberA, telegram_chat_id: "998877" };
    expect(redactMemberForPeer(memberA, peerWithTelegram).telegram_chat_id).toBeNull();
    expect(redactMemberForPeer(managerB, peerWithTelegram).telegram_chat_id).toBe("998877");
  });
});
