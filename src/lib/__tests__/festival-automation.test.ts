import { describe, it, expect, vi } from "vitest";
import { buildCampaignTasksFromTemplates } from "@/lib/automation/festival-tasks";
import { runDailyAutomation } from "@/lib/automation/daily-runner";
import type { Festival, FestivalTaskTemplate } from "@/lib/types";

const sampleFestival: Festival = {
  id: "fest-1",
  festival_name: "Diwali Luxury Drop",
  festival_date: "2026-12-13",
  prep_start_date: "2026-12-03",
  prep_status: "Not Started",
  assigned_team: "mgr-1",
  assigned_member_ids: ["des-1", "soc-1"],
  reminder_sent: false,
  tasks_generated: false,
  campaign_notes: "Watches & Handbags",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

const sampleTemplates: FestivalTaskTemplate[] = [
  {
    id: "t-10",
    days_before: 10,
    task_name: "Confirm owner",
    department: "Management",
    priority: "Urgent",
    description: "Lock owner",
    active: true,
    sort_order: 1,
    created_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "t-7",
    days_before: 7,
    task_name: "Prepare graphics",
    department: "Design",
    priority: "High",
    description: "Reels and posters",
    active: true,
    sort_order: 2,
    created_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "t-0",
    days_before: 0,
    task_name: "Publish content",
    department: "Social Media",
    priority: "Urgent",
    description: "Launch posts",
    active: true,
    sort_order: 3,
    created_at: "2026-12-01T00:00:00Z",
  },
];

describe("Festival campaign task generator", () => {
  it("computes scheduled dates relative to festival_date and matches department assignees", () => {
    const members = [
      { id: "des-1", department: "Design" as const, active: true },
      { id: "soc-1", department: "Social Media" as const, active: true },
      { id: "mgr-1", department: "Marketing" as const, active: true },
    ];

    const tasks = buildCampaignTasksFromTemplates(
      sampleFestival,
      sampleTemplates,
      members,
      "mgr-1"
    );

    expect(tasks).toHaveLength(3);
    expect(tasks[0]).toMatchObject({
      task_name: "Diwali Luxury Drop: Confirm owner",
      task_date: "2026-12-03",
      assigned_to: "mgr-1", // fallback to festival.assigned_team
      related_festival: "fest-1",
    });
    expect(tasks[1]).toMatchObject({
      task_name: "Diwali Luxury Drop: Prepare graphics",
      task_date: "2026-12-06",
      assigned_to: "des-1",
    });
    expect(tasks[2]).toMatchObject({
      task_name: "Diwali Luxury Drop: Publish content",
      task_date: "2026-12-13",
      assigned_to: "soc-1",
    });
  });
});

describe("Daily automation runner", () => {
  it("triggers 10-day festival reminder, generates tasks, and sends overdue digest without duplicates", async () => {
    const insertedTables: Record<string, unknown[][]> = {};
    const updatedTables: Array<{ table: string; payload: unknown }> = [];

    const makeBuilder = (table: string) => {
      const filters: Array<[string, unknown]> = [];
      const chain = {
        select: () => chain,
        eq: (col: string, val: unknown) => {
          filters.push([col, val]);
          return chain;
        },
        neq: () => chain,
        in: () => chain,
        order: () => chain,
        limit: () => chain,
        insert: (rows: unknown) => {
          const arr = Array.isArray(rows) ? rows : [rows];
          insertedTables[table] = insertedTables[table] ?? [];
          insertedTables[table].push(arr);
          return Promise.resolve({ error: null });
        },
        update: (payload: unknown) => {
          updatedTables.push({ table, payload });
          const updateChain = {
            eq: () => updateChain,
            select: () => updateChain,
            maybeSingle: () =>
              Promise.resolve({ data: { id: "fest-1" }, error: null }),
            then: (resolve: (value: { error: null }) => void) =>
              Promise.resolve(resolve({ error: null })),
          };
          return updateChain;
        },
        delete: () => ({
          in: () => Promise.resolve({ error: null }),
        }),
        then: (resolve: (value: { data: unknown[]; error: null }) => void) => {
          if (table === "team_members") {
            return Promise.resolve(
              resolve({
                data: [
                  {
                    id: "mgr-1",
                    name: "Nisha",
                    email: "nisha@luxepremium.in",
                    department: "Marketing",
                    role: "Owner",
                    active: true,
                    telegram_chat_id: null,
                  },
                  {
                    id: "des-1",
                    name: "Meera",
                    email: "meera@luxepremium.in",
                    department: "Design",
                    role: "Team Member",
                    active: true,
                    telegram_chat_id: null,
                  },
                ],
                error: null,
              })
            );
          }
          if (table === "festivals") {
            return Promise.resolve(resolve({ data: [sampleFestival], error: null }));
          }
          if (table === "festival_task_templates") {
            return Promise.resolve(resolve({ data: sampleTemplates, error: null }));
          }
          if (table === "tasks") {
            return Promise.resolve(
              resolve({
                data: [
                  {
                    id: "task-over-1",
                    task_name: "Late Shoot",
                    assigned_to: "des-1",
                    task_date: "2026-12-01",
                    deadline: "2026-12-02",
                    department: "Design",
                    priority: "High",
                    status: "To Do",
                  },
                ],
                error: null,
              })
            );
          }
          if (table === "automation_logs") {
            return Promise.resolve(resolve({ data: [], error: null }));
          }
          return Promise.resolve(resolve({ data: [], error: null }));
        },
      };
      return chain;
    };

    const mockAdmin = {
      from: vi.fn((table: string) => makeBuilder(table)),
    } as unknown as Parameters<typeof runDailyAutomation>[0];

    const summary = await runDailyAutomation(
      mockAdmin,
      new Date("2026-12-03T08:00:00+05:30")
    );

    expect(summary.runDate).toBe("2026-12-03");
    expect(summary.festivalsTriggered).toBe(1);
    expect(summary.festivalTasksGenerated).toBe(3);
    expect(summary.overdueTasksCount).toBe(1);
    expect(summary.overdueDigestSent).toBe(true);
    expect(summary.errors).toEqual([]);
    expect(insertedTables.tasks?.[0]).toHaveLength(3);
    expect(
      updatedTables.some(
        (u) =>
          u.table === "festivals" &&
          (u.payload as { reminder_sent?: boolean }).reminder_sent === true
      )
    ).toBe(true);
  });
});
