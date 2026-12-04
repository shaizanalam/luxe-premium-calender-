"use client";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { canManageWorkspace } from "@/lib/permissions";
import { diffDays, formatReadableDate, isTaskOverdue } from "@/lib/date";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { CreateTaskModal } from "@/components/tasks/CreateTaskModal";
import {
  Bell,
  BellRing,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  Kanban,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  SunMedium,
  Users,
  X,
  Zap,
} from "lucide-react";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const bellWrapRef = useRef<HTMLDivElement>(null);
  const {
    data,
    tasks,
    festivals,
    notifications,
    unreadCount,
    searchQuery,
    setSearchQuery,
    openCreateTaskModal,
    pushSubscribed,
    pushPermission,
    enableWebPush,
    markNotificationRead,
    markAllNotificationsRead,
  } = useWorkspace();

  const [bellOpen, setBellOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const darkMode = useSyncExternalStore(
    (callback) => {
      window.addEventListener("luxe-theme-change", callback);
      return () => window.removeEventListener("luxe-theme-change", callback);
    },
    () => {
      const saved = localStorage.getItem("luxe-theme");
      return saved ? saved === "dark" : true;
    },
    () => true
  );

  const currentMember = data.currentMember;
  const isLeader = canManageWorkspace(currentMember);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.documentElement.setAttribute(
      "data-theme",
      darkMode ? "dark" : "light"
    );
  }, [darkMode]);

  const toggleTheme = (btn?: HTMLElement | null) => {
    const next = !darkMode;
    const apply = () => {
      localStorage.setItem("luxe-theme", next ? "dark" : "light");
      document.documentElement.classList.toggle("dark", next);
      document.documentElement.setAttribute(
        "data-theme",
        next ? "dark" : "light"
      );
      window.dispatchEvent(new Event("luxe-theme-change"));
    };

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    if (!doc.startViewTransition || reduceMotion || !btn) {
      apply();
      return;
    }

    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const end = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    doc
      .startViewTransition(apply)
      .ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${end}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 520,
            easing: "cubic-bezier(0.65, 0, 0.35, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {});
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape") {
        setBellOpen(false);
        setMobileMenuOpen(false);
      } else if (!inInput && e.key.toLowerCase() === "n" && isLeader) {
        e.preventDefault();
        openCreateTaskModal();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isLeader, openCreateTaskModal]);

  useEffect(() => {
    if (!bellOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (bellWrapRef.current && !bellWrapRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [bellOpen]);

  const todayCount = useMemo(
    () =>
      tasks.filter(
        (t) => t.task_date === data.todayIST && t.status !== "Done"
      ).length,
    [tasks, data.todayIST]
  );

  const overdueCount = useMemo(
    () => tasks.filter((t) => isTaskOverdue(t, data.todayIST)).length,
    [tasks, data.todayIST]
  );

  const nextFestival = useMemo(() => {
    return (
      festivals
        .map((f) => ({
          festival: f,
          daysLeft: diffDays(data.todayIST, f.festival_date),
          daysToPrep: diffDays(data.todayIST, f.prep_start_date),
        }))
        .find((item) => item.daysLeft >= 0) ?? null
    );
  }, [data.todayIST, festivals]);

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  const navItems = [
    {
      href: "/",
      label: "Today's tasks",
      mobileLabel: "Today",
      icon: SunMedium,
      badge: todayCount > 0 ? String(todayCount) : null,
      badgeTone: "neutral",
    },
    {
      href: "/tasks",
      label: "All views",
      mobileLabel: "Views",
      icon: Kanban,
      badge: overdueCount > 0 ? `${overdueCount} overdue` : null,
      badgeTone: "danger",
    },
    {
      href: "/festivals",
      label: "Festival calendar",
      mobileLabel: "Festivals",
      icon: CalendarRange,
      badge: null,
      badgeTone: "neutral",
    },
    {
      href: "/team",
      label: "Team directory",
      mobileLabel: "Team",
      icon: Users,
      badge: null,
      badgeTone: "neutral",
    },
    {
      href: "/automation",
      label: "Automation",
      mobileLabel: "Alerts",
      icon: Zap,
      badge: null,
      badgeTone: "neutral",
    },
  ];

  return (
    <div className="min-h-[100dvh] flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2 focus:rounded-[6px] focus:bg-[var(--btn-primary-bg)] focus:text-[var(--btn-primary-ink)] focus:text-xs focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Desktop Bottle Green Brand Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-[264px] flex-col bg-[var(--sidebar)] text-[#E6E1D3] sticky top-0 h-[100dvh] shrink-0">
        <div className="px-5 py-5 border-b border-[rgba(233,228,216,0.1)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-[6px] bg-white/[0.08] border border-[#B8935A]/45 text-[#B8935A] flex items-center justify-center font-display font-medium text-base shrink-0">
            L
          </div>
          <p className="font-display text-lg text-[#E6E1D3] truncate">
            Luxe Calendar
          </p>
        </div>

        <nav className="px-3 py-4 flex-1 overflow-y-auto space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[6px] text-sm transition-colors ${
                  active
                    ? "bg-white/[0.11] border border-[#B8935A]/35 text-[#E6E1D3] font-medium"
                    : "border border-transparent text-[#E6E1D3]/75 hover:text-[#E6E1D3] hover:bg-white/[0.06]"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[#B8935A]" : "text-[#E6E1D3]/60"
                    }`}
                    strokeWidth={1.5}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-[6px] ${
                      item.badgeTone === "danger"
                        ? "bg-[#E0674F]/20 text-[#F29C89]"
                        : "bg-white/[0.12] text-[#E6E1D3]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 space-y-4">
          {nextFestival && (
            <Link
              href="/festivals"
              className="block rounded-[10px] bg-white/[0.06] border border-[rgba(233,228,216,0.12)] p-3 hover:bg-white/[0.1] transition-colors"
            >
              <span className="text-[11px] text-[#B8935A] font-medium block">
                Upcoming festival
              </span>
              <p className="text-xs font-medium text-[#E6E1D3] mt-1 truncate">
                {nextFestival.festival.festival_name}
              </p>
              <p className="text-[11px] text-[#E6E1D3]/65 tabular-nums mt-0.5">
                {nextFestival.daysToPrep <= 0
                  ? `${nextFestival.daysLeft} days to launch`
                  : `Prep starts in ${nextFestival.daysToPrep} days`}
              </p>
            </Link>
          )}

          {currentMember && (
            <div className="pt-3 border-t border-[rgba(233,228,216,0.1)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#E6E1D3] truncate">
                  {currentMember.name}
                </p>
                <p className="text-[11px] text-[#E6E1D3]/60 truncate">
                  {currentMember.role}, {currentMember.department}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="shrink-0 inline-flex items-center gap-1 px-2 py-1.5 rounded-[6px] text-xs text-[#E6E1D3]/75 hover:text-[#E6E1D3] hover:bg-white/[0.08] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span className="sr-only sm:not-sr-only">Sign out</span>
              </button>
            </div>
          )}

          <p className="text-[11px] text-[#E6E1D3]/45">
            Watches, Leather &amp; Eyewear
          </p>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
        {/* Top Utility Bar (Liquid Glass Frosted Header) */}
        <header className="sticky top-0 z-30 bg-[var(--glass)] backdrop-blur-xl backdrop-saturate-150 border-b border-[var(--line)] pt-[env(safe-area-inset-top)]">
          <div className="px-3.5 sm:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {currentMember && (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="md:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] min-h-[38px]"
                  aria-label="Open account and app menu"
                >
                  <Menu
                    className="w-4 h-4 text-[var(--accent)]"
                    strokeWidth={1.5}
                  />
                  <span className="font-display text-sm truncate max-w-[100px]">
                    Luxe
                  </span>
                </button>
              )}

              <div className="hidden sm:flex items-center gap-2 text-xs tabular-nums text-[var(--text-secondary)] shrink-0">
                <CalendarDays
                  className="w-3.5 h-3.5 text-[var(--accent)]"
                  strokeWidth={1.5}
                />
                <span>{formatReadableDate(data.todayIST)}</span>
              </div>

              <div className="relative flex-1 sm:w-64 sm:flex-initial hidden sm:block">
                <Search
                  className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks or people"
                  aria-label="Search tasks and team members"
                  className="w-full rounded-[6px] pl-8 pr-14 py-1.5 text-xs bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
                <kbd className="pointer-events-none hidden lg:inline-flex items-center px-1.5 py-0.5 text-[11px] font-sans rounded-[4px] border border-[var(--border-hairline)] text-[var(--text-muted)] bg-[var(--bg-subtle)] absolute right-2 top-1.5">
                  Ctrl K
                </kbd>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !mobileSearchOpen;
                  setMobileSearchOpen(next);
                  if (next) {
                    setTimeout(() => mobileSearchRef.current?.focus(), 40);
                  }
                }}
                aria-label="Toggle search"
                aria-expanded={mobileSearchOpen}
                className="sm:hidden p-2 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] min-w-[40px] min-h-[40px] flex items-center justify-center"
              >
                <Search className="w-4 h-4" strokeWidth={1.5} />
              </button>

              {pushPermission !== "unsupported" && !pushSubscribed && (
                <button
                  type="button"
                  onClick={enableWebPush}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] active:scale-[0.98] transition-[color,border-color,transform]"
                  title="Enable browser and mobile lock-screen alerts"
                >
                  <BellRing className="w-3.5 h-3.5" strokeWidth={1.5} /> Enable push
                </button>
              )}

              <button
                type="button"
                onClick={(e) => toggleTheme(e.currentTarget)}
                className="p-2 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center"
                aria-label="Toggle dark mode"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4" strokeWidth={1.5} />
                ) : (
                  <Moon className="w-4 h-4" strokeWidth={1.5} />
                )}
              </button>

              <div ref={bellWrapRef} className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  aria-expanded={bellOpen}
                  className="relative p-2 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" strokeWidth={1.5} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-[6px] bg-[var(--danger)] text-white text-[11px] tabular-nums font-medium flex items-center justify-center">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {bellOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.14 } }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: "top right" }}
                      className="fixed inset-x-3 top-16 sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-96 atelier-glass rounded-[12px] overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
                        <span className="text-xs font-medium">
                          Alerts ({unreadCount} unread)
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                          >
                            <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.5} /> Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-hairline)]">
                        {notifications.length === 0 ? (
                          <p className="p-6 text-center text-xs text-[var(--text-muted)]">
                            No notifications yet
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                if (!n.is_read) markNotificationRead(n.id);
                                setBellOpen(false);
                                if (n.link_url) router.push(n.link_url);
                              }}
                              className={`w-full text-left px-4 py-3 hover:bg-[var(--bg-hover)] transition-colors flex items-start gap-2.5 ${
                                !n.is_read ? "bg-[var(--surface-2)]/65" : ""
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                                  !n.is_read
                                    ? "bg-[var(--accent)]"
                                    : "bg-transparent"
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium">{n.title}</p>
                                <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                                  {n.body}
                                </p>
                              </div>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {isLeader && (
                <button
                  type="button"
                  onClick={() => openCreateTaskModal()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-[6px] text-xs font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] transition-[background-color,transform] min-h-[40px] sm:min-h-[34px]"
                  aria-label="New task"
                >
                  <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" strokeWidth={1.75} />
                  <span className="hidden sm:inline">New task</span>
                </button>
              )}
            </div>
          </div>

          {mobileSearchOpen && (
            <div className="sm:hidden px-3.5 pb-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  ref={mobileSearchRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks or people"
                  className="w-full rounded-[6px] pl-9 pr-9 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-2 p-1 text-[var(--text-muted)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        <main
          id="main-content"
          className="flex-1 p-4 sm:p-8 max-w-[1360px] w-full mx-auto"
        >
          {children}
        </main>
      </div>

      {/* Mobile Account & Quick Actions Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && currentMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[4px]"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-72 max-w-[85vw] bg-[var(--sidebar)] text-[#E6E1D3] h-full flex flex-col justify-between p-5 shadow-2xl"
            >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-[6px] bg-white/[0.08] border border-[#B8935A]/45 text-[#B8935A] flex items-center justify-center font-display font-medium text-base">
                    L
                  </span>
                  <p className="font-display text-lg">Luxe Calendar</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-[6px] text-[#E6E1D3]/75 hover:bg-white/10"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-0.5 pt-1">
                <p className="text-[11px] text-[#B8935A] tabular-nums">
                  {formatReadableDate(data.todayIST)}
                </p>
                <p className="text-sm font-medium">{currentMember.name}</p>
                <p className="text-xs text-[#E6E1D3]/70">
                  {currentMember.role}, {currentMember.department}
                </p>
              </div>

              {nextFestival && (
                <Link
                  href="/festivals"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-[10px] bg-white/[0.06] border border-[rgba(233,228,216,0.12)] p-3.5"
                >
                  <p className="text-[11px] text-[#B8935A] font-medium">
                    Upcoming festival
                  </p>
                  <p className="text-xs font-medium mt-1">
                    {nextFestival.festival.festival_name}
                  </p>
                  <p className="text-[11px] text-[#E6E1D3]/70 tabular-nums mt-0.5">
                    {nextFestival.daysToPrep <= 0
                      ? `${nextFestival.daysLeft} days to launch`
                      : `Prep starts in ${nextFestival.daysToPrep} days`}
                  </p>
                </Link>
              )}

              {pushPermission !== "unsupported" && !pushSubscribed && (
                <button
                  type="button"
                  onClick={() => {
                    enableWebPush();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-[6px] text-xs font-medium bg-[#B8935A] text-[#171C18]"
                >
                  <BellRing className="w-4 h-4" strokeWidth={1.5} /> Enable push alerts
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-[rgba(233,228,216,0.1)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#E6E1D3]/60 truncate">
                  {currentMember.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6E1D3]/85 hover:text-[#E6E1D3] shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} /> Sign out
                </button>
              </div>
              <p className="text-[11px] text-[#E6E1D3]/45">
                Watches, Leather &amp; Eyewear
              </p>
            </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Tab Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--sidebar)] text-[#E6E1D3] border-t border-[rgba(233,228,216,0.12)] pb-[env(safe-area-inset-bottom)] grid grid-cols-5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`min-h-[56px] flex flex-col items-center justify-center gap-1 text-[11px] relative ${
                active ? "text-[#E6E1D3] font-medium" : "text-[#E6E1D3]/65"
              }`}
            >
              {active && (
                <span className="absolute top-0 inset-x-4 h-0.5 bg-[#B8935A]" />
              )}
              <Icon
                className={`w-4 h-4 ${active ? "text-[#B8935A]" : ""}`}
                strokeWidth={1.5}
              />
              <span className="truncate">{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>

      <TaskDrawer />
      <CreateTaskModal />
    </div>
  );
}
