import { describe, it, expect, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AnalyticsWorkspace } from "@/components/analytics/AnalyticsWorkspace";
import type { WorkspaceBootstrapData } from "@/lib/workspace-data";

const mockData: WorkspaceBootstrapData = {
  configured: true,
  userEmail: "owner@luxepremium.in",
  todayIST: "2026-12-04",
  vapidPublicKey: null,
  channelsStatus: {
    inApp: true,
    webPush: false,
    telegram: false,
    webhook: false,
    resend: false,
  },
  currentMember: {
    id: "m-vikram",
    auth_user_id: "u-vikram",
    name: "Vikram Malhotra",
    email: "owner@luxepremium.in",
    phone: null,
    telegram_chat_id: null,
    department: "Management",
    role: "Owner",
    active: true,
    created_at: "2026-12-01T00:00:00Z",
  },
  members: [
    {
      id: "m-vikram",
      auth_user_id: "u-vikram",
      name: "Vikram Malhotra",
      email: "owner@luxepremium.in",
      phone: null,
      telegram_chat_id: null,
      department: "Management",
      role: "Owner",
      active: true,
      created_at: "2026-12-01T00:00:00Z",
    },
    {
      id: "m-aarav",
      auth_user_id: "u-aarav",
      name: "Aarav Sharma",
      email: "aarav@luxepremium.in",
      phone: null,
      telegram_chat_id: null,
      department: "Social Media",
      role: "Team Member",
      active: true,
      created_at: "2026-12-01T00:00:00Z",
    },
  ],
  festivals: [
    {
      id: "f-winter",
      festival_name: "Winter Atelier Showcase",
      festival_date: "2026-12-10",
      prep_start_date: "2026-11-30",
      prep_status: "In Progress",
      assigned_team: null,
      assigned_member_ids: ["m-vikram"],
      reminder_sent: true,
      tasks_generated: true,
      campaign_notes: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    },
  ],
  templates: [],
  notifications: [],
  logs: [],
  tasks: [
    {
      id: "t-done",
      task_name: "Sign off VIP packaging",
      assigned_to: "m-vikram",
      task_date: "2026-12-04",
      deadline: "2026-12-04",
      department: "Management",
      priority: "High",
      status: "Done",
      description: null,
      related_festival: "f-winter",
      completed_on: "2026-12-04",
      created_by: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-04T00:00:00Z",
    },
    {
      id: "t-overdue",
      task_name: "Publish watch macro teaser",
      assigned_to: "m-aarav",
      task_date: "2026-12-02",
      deadline: "2026-12-03",
      department: "Social Media",
      priority: "Urgent",
      status: "In Progress",
      description: null,
      related_festival: "f-winter",
      completed_on: null,
      created_by: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-03T00:00:00Z",
    },
  ],
};

let activeMember = mockData.currentMember!;

vi.mock("@/components/workspace/WorkspaceProvider", () => ({
  useWorkspace: () => ({
    data: { ...mockData, currentMember: activeMember },
    tasks: mockData.tasks,
    members: mockData.members,
    festivals: mockData.festivals,
  }),
}));

describe("AnalyticsWorkspace", () => {
  beforeEach(() => {
    localStorage.setItem("luxe-theme", "dark");
    activeMember = mockData.currentMember!;
  });

  it("renders live operational metrics, velocity SVG graph, status donut, and team bars", () => {
    render(<AnalyticsWorkspace />);

    expect(screen.getAllByText("50%").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("1 of 2 tasks done")).toBeInTheDocument();
    expect(screen.getByText("7-Day Task Velocity")).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Task velocity area and stacked column graph",
      })
    ).toBeInTheDocument();
    expect(screen.getByText("Status Distribution")).toBeInTheDocument();
    expect(screen.getByText("Department Workload")).toBeInTheDocument();
    expect(screen.getByText("Team Workload")).toBeInTheDocument();
    expect(screen.getByText("Winter Atelier Showcase")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "14d" }));
    expect(screen.getByText("14-Day Task Velocity")).toBeInTheDocument();
  });

  it("hides Analytics completely from Team Members", () => {
    activeMember = mockData.members[1]!; // Aarav Sharma, Social Media, Team Member
    const { container } = render(<AnalyticsWorkspace />);

    expect(container.firstChild).toBeNull();
  });
});
