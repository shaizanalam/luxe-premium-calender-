import { describe, it, expect, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TodayWorkspace } from "@/components/dashboard/TodayWorkspace";
import type { WorkspaceBootstrapData } from "@/lib/workspace-data";

const mockUpdateStatus = vi.fn().mockResolvedValue(true);

const mockBootstrap: WorkspaceBootstrapData = {
  configured: true,
  userEmail: "aarav@luxepremium.in",
  todayIST: "2026-12-03",
  vapidPublicKey: null,
  channelsStatus: {
    inApp: true,
    webPush: false,
    telegram: false,
    webhook: false,
    resend: false,
  },
  currentMember: {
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
  members: [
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
    {
      id: "m-meera",
      auth_user_id: "u-meera",
      name: "Meera Nair",
      email: "meera@luxepremium.in",
      phone: null,
      telegram_chat_id: null,
      department: "Design",
      role: "Team Member",
      active: true,
      created_at: "2026-12-01T00:00:00Z",
    },
  ],
  festivals: [],
  templates: [],
  notifications: [],
  logs: [],
  tasks: [
    {
      id: "t-1",
      task_name: "Instagram reel — Chrono Watch",
      assigned_to: "m-aarav",
      task_date: "2026-12-03",
      deadline: "2026-12-03",
      department: "Social Media",
      priority: "High",
      status: "In Progress",
      description: null,
      related_festival: null,
      completed_on: null,
      created_by: null,
      created_at: "2026-12-03T00:00:00Z",
      updated_at: "2026-12-03T00:00:00Z",
    },
    {
      id: "t-2",
      task_name: "Product photography — Eyewear",
      assigned_to: "m-meera",
      task_date: "2026-12-03",
      deadline: "2026-12-03",
      department: "Design",
      priority: "Normal",
      status: "To Do",
      description: null,
      related_festival: null,
      completed_on: null,
      created_by: null,
      created_at: "2026-12-03T00:00:00Z",
      updated_at: "2026-12-03T00:00:00Z",
    },
    {
      id: "t-overdue",
      task_name: "Old overdue task",
      assigned_to: "m-aarav",
      task_date: "2026-12-01",
      deadline: "2026-12-02",
      department: "Social Media",
      priority: "Urgent",
      status: "To Do",
      description: null,
      related_festival: null,
      completed_on: null,
      created_by: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    },
  ],
};

let activeMember = mockBootstrap.currentMember!;

vi.mock("@/components/workspace/WorkspaceProvider", () => ({
  useWorkspace: () => ({
    data: { ...mockBootstrap, currentMember: activeMember },
    tasks: mockBootstrap.tasks,
    members: mockBootstrap.members,
    festivals: mockBootstrap.festivals,
    searchQuery: "",
    setSelectedTaskId: vi.fn(),
    openCreateTaskModal: vi.fn(),
    updateTaskStatus: mockUpdateStatus,
  }),
}));

describe("TodayWorkspace UI & Role Permissions", () => {
  beforeEach(() => {
    mockUpdateStatus.mockClear();
    activeMember = {
      ...mockBootstrap.currentMember!,
      role: "Owner",
      department: "Management",
    };
  });

  it("renders Today's Tasks grouped by person for Owner and computes matching summary counts", () => {
    render(<TodayWorkspace />);

    expect(
      screen.getByText("Instagram reel — Chrono Watch")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Product photography — Eyewear")
    ).toBeInTheDocument();
    expect(screen.queryByText("Old overdue task")).not.toBeInTheDocument();

    expect(screen.getByText("2 open today")).toBeInTheDocument();
    expect(screen.getByText("(2 scheduled)")).toBeInTheDocument();
    expect(screen.getByText("0 done")).toBeInTheDocument();
    expect(screen.getByText("1 overdue")).toBeInTheDocument();
  });

  it("filters down to personal queue and custom department selector for leaders", () => {
    activeMember = mockBootstrap.currentMember!;
    // Leader in Management can switch personal vs everyone and filter departments
    activeMember = {
      ...mockBootstrap.currentMember!,
      role: "Manager",
    };
    render(<TodayWorkspace />);

    fireEvent.click(screen.getByRole("button", { name: "My tasks" }));
    expect(
      screen.getByText("Instagram reel — Chrono Watch")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Product photography — Eyewear")
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Everyone" }));
    fireEvent.click(screen.getByLabelText("Filter by department"));
    fireEvent.click(screen.getByRole("option", { name: "Design" }));

    expect(
      screen.queryByText("Instagram reel — Chrono Watch")
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Product photography — Eyewear")
    ).toBeInTheDocument();
  });

  it("enables status control on own task and locks teammate task", () => {
    activeMember = mockBootstrap.currentMember!;
    render(<TodayWorkspace />);

    // Team Member (Social Media) sees own department task only, not Design task or dept filter
    expect(
      screen.getByText("Instagram reel — Chrono Watch")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Product photography — Eyewear")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Filter by department")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Everyone" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "My tasks" })
    ).not.toBeInTheDocument();

    const ownControl = screen.getByRole("button", {
      name: "Status for Instagram reel — Chrono Watch: In Progress",
    });
    expect(ownControl).not.toBeDisabled();

    fireEvent.click(ownControl);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Done" }));
    expect(mockUpdateStatus).toHaveBeenCalledWith("t-1", "Done");
  });

  it("renders separate person groups with initials avatars, quick toggle, and analytics link", () => {
    render(<TodayWorkspace />);

    expect(
      screen.getByRole("region", { name: "Tasks for Aarav Sharma" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Tasks for Meera Nair" })
    ).toBeInTheDocument();

    const pulseLink = screen.getByRole("link", {
      name: /Operations & Sales Analytics/i,
    });
    expect(pulseLink).toHaveAttribute("href", "/analytics");

    const quickCheck = screen.getByRole("button", {
      name: "Mark Instagram reel — Chrono Watch done",
    });
    fireEvent.click(quickCheck);
    expect(mockUpdateStatus).toHaveBeenCalledWith("t-1", "Done");
  });
});
