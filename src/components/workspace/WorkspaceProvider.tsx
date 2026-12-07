"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  AppNotification,
  AutomationLog,
  Festival,
  FestivalTaskTemplate,
  Task,
  TaskStatus,
  TeamMember,
} from "@/lib/types";
import type { WorkspaceBootstrapData } from "@/lib/workspace-data";
import { getTodayIST } from "@/lib/date";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { X, CheckCircle2, AlertCircle, Bell } from "lucide-react";

interface ToastItem {
  id: string;
  title: string;
  body?: string;
  tone: "success" | "error" | "info";
}

interface WorkspaceContextValue {
  data: WorkspaceBootstrapData;
  tasks: Task[];
  festivals: Festival[];
  members: TeamMember[];
  templates: FestivalTaskTemplate[];
  notifications: AppNotification[];
  logs: AutomationLog[];
  unreadCount: number;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedTaskId: string | null;
  setSelectedTaskId: (id: string | null) => void;
  createTaskModalOpen: boolean;
  createTaskDefaultDate: string | null;
  createTaskDefaultAssignee: string | null;
  openCreateTaskModal: (defaultDate?: string, defaultAssignee?: string) => void;
  closeCreateTaskModal: () => void;
  pushPermission: NotificationPermission | "unsupported";
  pushSubscribed: boolean;
  enableWebPush: () => Promise<void>;
  updateTaskStatus: (taskId: string, status: TaskStatus) => Promise<boolean>;
  updateTaskFields: (
    taskId: string,
    patch: Partial<Task>
  ) => Promise<boolean>;
  createTask: (payload: Record<string, unknown>) => Promise<boolean>;
  deleteTask: (taskId: string) => Promise<boolean>;
  nudgeTask: (taskId: string, message?: string) => Promise<boolean>;
  createFestival: (payload: Record<string, unknown>) => Promise<boolean>;
  updateFestival: (
    festivalId: string,
    patch: Partial<Festival>
  ) => Promise<boolean>;
  deleteFestival: (festivalId: string) => Promise<boolean>;
  generateFestivalTasks: (festivalId: string) => Promise<void>;
  addTeamMember: (payload: Record<string, unknown>) => Promise<boolean>;
  updateTeamMember: (
    memberId: string,
    patch: Partial<TeamMember>
  ) => Promise<boolean>;
  updateTemplate: (
    templateId: string,
    patch: Partial<FestivalTaskTemplate>
  ) => Promise<boolean>;
  updateMyAvatar: (avatarUrl: string) => Promise<boolean>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  runAutomationNow: () => Promise<Record<string, unknown> | null>;
  refreshAll: () => Promise<void>;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function WorkspaceProvider({
  initialData,
  children,
}: {
  initialData: WorkspaceBootstrapData;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>(initialData.tasks);
  const [festivals, setFestivals] = useState<Festival[]>(initialData.festivals);
  const [members, setMembers] = useState<TeamMember[]>(initialData.members);
  const [templates, setTemplates] = useState<FestivalTaskTemplate[]>(
    initialData.templates
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(
    initialData.notifications
  );
  const [logs, setLogs] = useState<AutomationLog[]>(initialData.logs);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [createTaskModalOpen, setCreateTaskModalOpen] = useState(false);
  const [createTaskDefaultDate, setCreateTaskDefaultDate] = useState<
    string | null
  >(null);
  const [createTaskDefaultAssignee, setCreateTaskDefaultAssignee] = useState<
    string | null
  >(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pushPermission, setPushPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const [pushSubscribed, setPushSubscribed] = useState(false);

  const pushToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Sync browser push capability & service worker registration
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      Promise.resolve().then(() => setPushPermission("unsupported"));
      return;
    }
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        setPushPermission(Notification.permission);
        return reg.pushManager.getSubscription();
      })
      .then((sub) => {
        setPushSubscribed(Boolean(sub));
      })
      .catch(() => {});
  }, []);

  const refreshAll = useCallback(async () => {
    if (!isSupabaseConfigured() || !initialData.currentMember) return;
    const supabase = createBrowserSupabaseClient();
    const [tRes, fRes, mRes, pRes, nRes, tplRes] = await Promise.all([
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
        .from("notifications")
        .select("*")
        .eq("recipient_id", initialData.currentMember.id)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("festival_task_templates")
        .select("*")
        .order("days_before", { ascending: false })
        .order("sort_order", { ascending: true }),
    ]);

    if (tRes.data) setTasks(tRes.data as Task[]);
    if (fRes.data) setFestivals(fRes.data as Festival[]);
    if (mRes.data) {
      const pushSet = new Set<string>(
        Array.isArray(pRes.data) ? (pRes.data as string[]) : []
      );
      setMembers(
        (mRes.data as TeamMember[]).map((m) => ({
          ...m,
          has_push: pushSet.has(m.id),
        }))
      );
    }
    if (nRes.data) setNotifications(nRes.data as AppNotification[]);
    if (tplRes.data) setTemplates(tplRes.data as FestivalTaskTemplate[]);

    if (
      initialData.currentMember.role === "Owner" ||
      initialData.currentMember.role === "Manager"
    ) {
      const lRes = await supabase
        .from("automation_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40);
      if (lRes.data) setLogs(lRes.data as AutomationLog[]);
    }
  }, [initialData.currentMember]);

  // Realtime subscriptions for tasks, festivals, and personal notifications
  useEffect(() => {
    if (!isSupabaseConfigured() || !initialData.currentMember) return;
    const supabase = createBrowserSupabaseClient();
    const memberId = initialData.currentMember.id;

    const channel = supabase
      .channel(`luxe-workspace-${memberId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_id=eq.${memberId}`,
        },
        (payload) => {
          const newNotif = payload.new as AppNotification;
          setNotifications((prev) => [newNotif, ...prev].slice(0, 40));
          pushToast({
            title: newNotif.title,
            body: newNotif.body,
            tone: "info",
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks" },
        () => {
          refreshAll();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "festivals" },
        () => {
          refreshAll();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [initialData.currentMember, pushToast, refreshAll]);

  // Subtle pointer radial sheen tracking across Subtle Atelier Glass panels (zero re-renders)
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !window.matchMedia("(pointer: fine)").matches
    ) {
      return;
    }
    const onPointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const panel = target?.closest?.(".atelier-panel") as HTMLElement | null;
      if (!panel) return;
      const rect = panel.getBoundingClientRect();
      panel.style.setProperty("--mx", `${Math.round(e.clientX - rect.left)}px`);
      panel.style.setProperty("--my", `${Math.round(e.clientY - rect.top)}px`);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  const enableWebPush = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator)
    ) {
      pushToast({
        title: "Browser push unsupported",
        body: "Use Chrome, Edge, or install Luxe Calendar to your phone home screen.",
        tone: "error",
      });
      return;
    }

    if (!initialData.vapidPublicKey) {
      pushToast({
        title: "VAPID keys not configured",
        body: "Generate free keys with npx web-push generate-vapid-keys and add to .env.local.",
        tone: "error",
      });
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission !== "granted") {
        pushToast({
          title: "Notifications blocked",
          body: "Allow notifications in browser site settings to receive free alerts.",
          tone: "error",
        });
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(initialData.vapidPublicKey),
      });

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Subscription save failed");
      }

      setPushSubscribed(true);
      pushToast({
        title: "Device Push Alerts Enabled",
        body: "You will now receive free instant task and 10-day festival reminders.",
        tone: "success",
      });
      await refreshAll();
    } catch (err) {
      pushToast({
        title: "Push setup failed",
        body: err instanceof Error ? err.message : "Could not enable push.",
        tone: "error",
      });
    }
  }, [initialData.vapidPublicKey, pushToast, refreshAll]);

  const updateTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus): Promise<boolean> => {
      const previous = tasks;
      const completedOn = status === "Done" ? getTodayIST() : null;
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, status, completed_on: completedOn } : t
        )
      );

      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) {
        setTasks(previous);
        const err = await res.json().catch(() => ({}));
        pushToast({
          title: "Update blocked",
          body: err.error || "You can only update your own assigned tasks.",
          tone: "error",
        });
        return false;
      }

      const data = await res.json();
      if (data.task) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? (data.task as Task) : t))
        );
      }
      return true;
    },
    [pushToast, tasks]
  );

  const updateTaskFields = useCallback(
    async (taskId: string, patch: Partial<Task>): Promise<boolean> => {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        pushToast({
          title: "Could not save task",
          body: err.error || "Permission denied.",
          tone: "error",
        });
        return false;
      }

      const data = await res.json();
      if (data.task) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? (data.task as Task) : t))
        );
      }
      pushToast({ title: "Task saved", tone: "success" });
      return true;
    },
    [pushToast]
  );

  const createTask = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        pushToast({
          title: "Failed to create task",
          body: err.error || "Check inputs.",
          tone: "error",
        });
        return false;
      }

      const data = await res.json();
      if (data.task) {
        setTasks((prev) => [data.task as Task, ...prev]);
      }
      pushToast({
        title: "Task created",
        body: "Assignee notified in-app & via push.",
        tone: "success",
      });
      return true;
    },
    [pushToast]
  );

  const deleteTask = useCallback(
    async (taskId: string): Promise<boolean> => {
      const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        pushToast({
          title: "Delete failed",
          body: err.error || "Permission denied.",
          tone: "error",
        });
        return false;
      }
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setSelectedTaskId((curr) => (curr === taskId ? null : curr));
      pushToast({ title: "Task deleted", tone: "info" });
      return true;
    },
    [pushToast]
  );

  const nudgeTask = useCallback(
    async (taskId: string, message?: string): Promise<boolean> => {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "nudge", message }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        pushToast({
          title: "Nudge failed",
          body: err.error || "Unable to send reminder.",
          tone: "error",
        });
        return false;
      }

      pushToast({
        title: "Reminder sent",
        body: "Notification sent to assignee.",
        tone: "success",
      });
      return true;
    },
    [pushToast]
  );

  const createFestival = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      const res = await fetch("/api/festivals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        pushToast({
          title: "Failed to add festival",
          body: err.error || "Invalid data",
          tone: "error",
        });
        return false;
      }
      const data = await res.json();
      if (data.festival) {
        setFestivals((prev) =>
          [...prev, data.festival as Festival].sort((a, b) =>
            a.festival_date.localeCompare(b.festival_date)
          )
        );
      }
      pushToast({ title: "Festival scheduled", tone: "success" });
      return true;
    },
    [pushToast]
  );

  const updateFestival = useCallback(
    async (
      festivalId: string,
      patch: Partial<Festival>
    ): Promise<boolean> => {
      const res = await fetch(`/api/festivals/${festivalId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        pushToast({
          title: "Update failed",
          body: err.error || "Permission denied.",
          tone: "error",
        });
        return false;
      }
      const data = await res.json();
      if (data.festival) {
        setFestivals((prev) =>
          prev.map((f) => (f.id === festivalId ? (data.festival as Festival) : f))
        );
      }
      pushToast({ title: "Festival updated", tone: "success" });
      return true;
    },
    [pushToast]
  );

  const deleteFestival = useCallback(
    async (festivalId: string): Promise<boolean> => {
      const res = await fetch(`/api/festivals/${festivalId}`, {
        method: "DELETE",
      });
      if (!res.ok) return false;
      setFestivals((prev) => prev.filter((f) => f.id !== festivalId));
      pushToast({ title: "Festival removed", tone: "info" });
      return true;
    },
    [pushToast]
  );

  const generateFestivalTasks = useCallback(
    async (festivalId: string) => {
      const res = await fetch(`/api/festivals/${festivalId}/generate-tasks`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        pushToast({
          title: "Task generation failed",
          body: data.error || "Error",
          tone: "error",
        });
        return;
      }
      if (data.skipped) {
        pushToast({
          title: "Already generated",
          body: "Campaign tasks were already created for this festival.",
          tone: "info",
        });
      } else {
        pushToast({
          title: `Generated ${data.createdCount} campaign tasks`,
          body: "Tasks linked and team notified.",
          tone: "success",
        });
        await refreshAll();
      }
    },
    [pushToast, refreshAll]
  );

  const addTeamMember = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        pushToast({
          title: "Could not add member",
          body: data.error || "Invalid inputs",
          tone: "error",
        });
        return false;
      }
      await refreshAll();
      pushToast({
        title: "Team member added",
        body: data.inviteSent
          ? "Auth invite email sent."
          : data.inviteWarning ?? "Added to directory.",
        tone: "success",
      });
      return true;
    },
    [pushToast, refreshAll]
  );

  const updateTeamMember = useCallback(
    async (memberId: string, patch: Partial<TeamMember>): Promise<boolean> => {
      const res = await fetch("/api/team", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: memberId, ...patch }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        pushToast({
          title: "Update failed",
          body: err.error || "Forbidden",
          tone: "error",
        });
        return false;
      }
      await refreshAll();
      pushToast({ title: "Member updated", tone: "success" });
      return true;
    },
    [pushToast, refreshAll]
  );

  const updateTemplate = useCallback(
    async (
      templateId: string,
      patch: Partial<FestivalTaskTemplate>
    ): Promise<boolean> => {
      const res = await fetch("/api/templates", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: templateId, ...patch }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data.template) {
        setTemplates((prev) =>
          prev.map((t) =>
            t.id === templateId ? (data.template as FestivalTaskTemplate) : t
          )
        );
      }
      pushToast({ title: "Campaign template saved", tone: "success" });
      return true;
    },
    [pushToast]
  );

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
  }, []);

  const runAutomationNow = useCallback(async () => {
    const res = await fetch("/api/cron/daily-reminders", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      pushToast({
        title: "Automation failed",
        body: data.error || "Unable to run automation check right now.",
        tone: "error",
      });
      return null;
    }
    await refreshAll();
    pushToast({
      title: "Daily check completed",
      body: `Festivals: ${data.summary?.festivalsTriggered ?? 0}, Tasks generated: ${
        data.summary?.festivalTasksGenerated ?? 0
      }, Overdue: ${data.summary?.overdueTasksCount ?? 0}`,
      tone: "success",
    });
    return data.summary ?? null;
  }, [pushToast, refreshAll]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  // Refresh server IST date if an overnight tab becomes visible on a new day
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && getTodayIST() !== initialData.todayIST) {
        router.refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [initialData.todayIST, router]);

  const openCreateTaskModal = useCallback(
    (defaultDate?: string, defaultAssignee?: string) => {
      setCreateTaskDefaultDate(defaultDate ?? null);
      setCreateTaskDefaultAssignee(defaultAssignee ?? null);
      setCreateTaskModalOpen(true);
    },
    []
  );

  const closeCreateTaskModal = useCallback(() => {
    setCreateTaskModalOpen(false);
    setCreateTaskDefaultDate(null);
    setCreateTaskDefaultAssignee(null);
  }, []);

  const [myAvatarOverride, setMyAvatarOverride] = useState<string | null>(null);

  const updateMyAvatar = useCallback(
    async (avatarUrl: string): Promise<boolean> => {
      const currentId = initialData.currentMember?.id;
      const prevAvatar =
        myAvatarOverride ?? initialData.currentMember?.avatar_url ?? null;

      setMyAvatarOverride(avatarUrl);
      if (currentId) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === currentId ? { ...m, avatar_url: avatarUrl } : m
          )
        );
      }

      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ avatar_url: avatarUrl }),
        });
        if (!res.ok) {
          const json = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(json.error || "Could not update avatar");
        }
        pushToast({ title: "Profile avatar updated", tone: "success" });
        return true;
      } catch (err) {
        setMyAvatarOverride(prevAvatar);
        if (currentId) {
          setMembers((prev) =>
            prev.map((m) =>
              m.id === currentId ? { ...m, avatar_url: prevAvatar } : m
            )
          );
        }
        pushToast({
          title: "Avatar update failed",
          body: err instanceof Error ? err.message : "Please try again.",
          tone: "error",
        });
        return false;
      }
    },
    [initialData.currentMember, myAvatarOverride, pushToast]
  );

  const scopedData = useMemo<WorkspaceBootstrapData>(() => {
    if (!initialData.currentMember || !myAvatarOverride) return initialData;
    return {
      ...initialData,
      currentMember: {
        ...initialData.currentMember,
        avatar_url: myAvatarOverride,
      },
    };
  }, [initialData, myAvatarOverride]);

  const value: WorkspaceContextValue = {
    data: scopedData,
    tasks,
    festivals,
    members,
    templates,
    notifications,
    logs,
    unreadCount,
    searchQuery,
    setSearchQuery,
    selectedTaskId,
    setSelectedTaskId,
    createTaskModalOpen,
    createTaskDefaultDate,
    createTaskDefaultAssignee,
    openCreateTaskModal,
    closeCreateTaskModal,
    pushPermission,
    pushSubscribed,
    enableWebPush,
    updateTaskStatus,
    updateTaskFields,
    createTask,
    deleteTask,
    nudgeTask,
    createFestival,
    updateFestival,
    deleteFestival,
    generateFestivalTasks,
    addTeamMember,
    updateTeamMember,
    updateTemplate,
    updateMyAvatar,
    markNotificationRead,
    markAllNotificationsRead,
    runAutomationNow,
    refreshAll,
    pushToast,
  };

  return (
    <MotionConfig reducedMotion="user">
      <WorkspaceContext.Provider value={value}>
        {children}
        {/* Floating Live Toast Stack */}
        <div className="fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.16 } }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto"
              >
                <LiquidGlass
                  radius={14}
                  bevelDepth={8}
                  scale={18}
                  aberration={1}
                  frost={1.4}
                  tint={0.04}
                  className="border border-[var(--border-strong)] shadow-[var(--shadow-popover)]"
                  style={{ backgroundColor: "rgba(18, 18, 22, 0.94)" }}
                  contentClassName="px-4 py-3 flex items-start gap-3"
                >
                {toast.tone === "success" ? (
                  <CheckCircle2
                    className="w-4 h-4 text-[var(--status-ok)] mt-0.5 shrink-0"
                    strokeWidth={1.5}
                  />
                ) : toast.tone === "error" ? (
                  <AlertCircle
                    className="w-4 h-4 text-[var(--danger-text)] mt-0.5 shrink-0"
                    strokeWidth={1.5}
                  />
                ) : (
                  <Bell
                    className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0"
                    strokeWidth={1.5}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    {toast.title}
                  </p>
                  {toast.body && (
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                      {toast.body}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setToasts((prev) => prev.filter((t) => t.id !== toast.id))
                  }
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                </LiquidGlass>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </WorkspaceContext.Provider>
    </MotionConfig>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}
