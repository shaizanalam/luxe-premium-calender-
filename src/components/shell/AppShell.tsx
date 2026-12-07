"use client";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { canManageWorkspace } from "@/lib/permissions";
import {
  diffDays,
  formatReadableDate,
  formatShortDate,
  isTaskOverdue,
} from "@/lib/date";
import { AnimatePresence, motion } from "motion/react";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { CreateTaskModal } from "@/components/tasks/CreateTaskModal";
import { MemberAvatar } from "@/components/ui/MemberAvatar";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import {
  LiquidNavbar,
  type LiquidNavItem,
  type NimbusFx,
} from "@/components/ui/liquid-glass-navbar";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import {
  BarChart3,
  Bell,
  BellRing,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  Kanban,
  LogOut,
  Plus,
  Search,
  SunMedium,
  User,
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

  const currentMember = data.currentMember;
  const isLeader = canManageWorkspace(currentMember);

  useEffect(() => {
    if (
      currentMember &&
      !isLeader &&
      (pathname === "/analytics" ||
        pathname === "/team" ||
        pathname === "/automation")
    ) {
      router.replace("/");
    }
  }, [currentMember, isLeader, pathname, router]);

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
      leaderOnly: false,
    },
    {
      href: "/tasks",
      label: "All views",
      mobileLabel: "Views",
      icon: Kanban,
      badge: overdueCount > 0 ? `${overdueCount} overdue` : null,
      badgeTone: "danger",
      leaderOnly: false,
    },
    {
      href: "/analytics",
      label: "Analytics",
      mobileLabel: "Analytics",
      icon: BarChart3,
      badge: null,
      badgeTone: "neutral",
      leaderOnly: true,
    },
    {
      href: "/festivals",
      label: "Festival calendar",
      mobileLabel: "Festivals",
      icon: CalendarRange,
      badge: null,
      badgeTone: "neutral",
      leaderOnly: false,
    },
    {
      href: "/team",
      label: "Team directory",
      mobileLabel: "Team",
      icon: Users,
      badge: null,
      badgeTone: "neutral",
      leaderOnly: true,
    },
    {
      href: "/automation",
      label: "Automation",
      mobileLabel: "Alerts",
      icon: Zap,
      badge: null,
      badgeTone: "neutral",
      leaderOnly: true,
    },
    {
      href: "/profile",
      label: "Profile",
      mobileLabel: "Profile",
      icon: User,
      badge: null,
      badgeTone: "neutral",
      leaderOnly: false,
    },
  ].filter((item) => isLeader || !item.leaderOnly);

  const mobileBottomTabs = isLeader
    ? navItems.filter((item) =>
      ["/", "/tasks", "/analytics", "/festivals", "/profile"].includes(
        item.href
      )
    )
    : navItems.slice(0, 5);
  const activePageTitle =
    navItems.find((item) => item.href === pathname)?.mobileLabel ?? "Luxe";

  const FX_BY_ROUTE: Record<string, NimbusFx> = {
    "/": "glow",
    "/tasks": "pop",
    "/analytics": "spin",
    "/festivals": "drop",
    "/team": "pop",
    "/automation": "spin",
    "/profile": "wave",
  };

  const liquidSidebarItems: LiquidNavItem[] = navItems.map((item) => {
    const TabIcon = item.icon;
    return {
      label: item.label,
      href: item.href,
      badge: item.badge,
      badgeTone: item.badgeTone as "neutral" | "danger",
      icon: <TabIcon className="w-[17px] h-[17px]" strokeWidth={1.75} />,
      fx: FX_BY_ROUTE[item.href] ?? "pop",
    };
  });

  const activeSidebarIndex = Math.max(
    0,
    navItems.findIndex((item) => item.href === pathname)
  );

  const liquidMobileItems: LiquidNavItem[] = mobileBottomTabs.map((item) => {
    const TabIcon = item.icon;
    return {
      label: item.mobileLabel,
      href: item.href,
      icon: <TabIcon className="w-[18px] h-[18px]" strokeWidth={1.75} />,
      fx: FX_BY_ROUTE[item.href] ?? "pop",
    };
  });

  const activeMobileTabIndex = Math.max(
    0,
    mobileBottomTabs.findIndex((item) => item.href === pathname)
  );

  return (
    <div className="min-h-[100dvh] flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2 focus:rounded-[6px] focus:bg-[var(--btn-primary-bg)] focus:text-[var(--btn-primary-ink)] focus:text-xs focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Desktop Minimalist Monochrome Sidebar */}
      <aside className="hidden md:flex md:w-56 lg:w-[236px] flex-col bg-[var(--sidebar)] text-[#FAFAFA] border-r border-[var(--line)] sticky top-0 h-[100dvh] shrink-0">
        <div className="px-5 py-5 border-b border-white/[0.08] flex items-center gap-3">
          <div className="w-8 h-8 rounded-[6px] bg-white/[0.07] border border-white/20 text-white flex items-center justify-center font-display font-medium text-base shrink-0">
            L
          </div>
          <p className="font-display text-lg text-[#FAFAFA] truncate">
            Luxe Calendar
          </p>
        </div>

        <div className="px-2.5 py-4 flex-1 overflow-y-auto overflow-x-hidden">
          <LiquidNavbar
            orientation="vertical"
            tone="dark"
            compact={false}
            items={liquidSidebarItems}
            active={activeSidebarIndex}
            onChange={(_idx, item) => {
              if (item.href) router.push(item.href);
            }}
          />
        </div>

        <div className="p-3.5 space-y-3 border-t border-white/[0.08]">
          {nextFestival && (
            <Link href="/festivals" className="block">
              <LiquidGlass
                radius={12}
                bevelDepth={10}
                scale={22}
                aberration={2}
                frost={0.5}
                tint={0.05}
                className="border border-white/[0.12] hover:border-white/[0.22] transition-colors p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/65">
                    <CalendarRange className="w-3.5 h-3.5 text-white/75" strokeWidth={1.5} />
                    Upcoming
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full bg-white/[0.12] text-white/95">
                    {nextFestival.daysToPrep <= 0
                      ? `${nextFestival.daysLeft}d left`
                      : `In ${nextFestival.daysToPrep}d`}
                  </span>
                </div>
                <p className="text-[13px] font-semibold text-white leading-snug line-clamp-2">
                  {nextFestival.festival.festival_name}
                </p>
                <p className="text-[11px] text-white/60 tabular-nums">
                  {nextFestival.daysToPrep <= 0
                    ? `${nextFestival.daysLeft} days to launch`
                    : `Prep starts in ${nextFestival.daysToPrep} days`}
                </p>
              </LiquidGlass>
            </Link>
          )}

          {currentMember && (
            <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <Link
                href="/profile"
                className="flex items-center gap-2.5 min-w-0 flex-1 rounded-[8px] p-1 -ml-1 hover:bg-white/[0.06] transition-colors"
              >
                <MemberAvatar
                  name={currentMember.name}
                  avatarUrl={currentMember.avatar_url}
                  size="sm"
                  highlight
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-white truncate leading-tight">
                    {currentMember.name}
                  </p>
                  <p className="text-[11px] text-white/60 truncate mt-0.5">
                    {currentMember.role} · {currentMember.department}
                  </p>
                </div>
              </Link>
              <IconButton
                variant="ghost"
                size="sm"
                label="Sign out"
                tooltip="Sign out"
                icon={<Icon icon={LogOut} />}
                clickAction={handleSignOut}
                className="shrink-0 text-white/70 hover:text-white hover:bg-white/[0.1]"
              />
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-0">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 bg-[var(--glass)] backdrop-blur-xl backdrop-saturate-150 border-b border-[var(--line)] pt-[env(safe-area-inset-top)]">
          <div className="px-3.5 sm:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1 md:flex-initial">
              {currentMember && (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open account and quick navigation"
                  className="md:hidden flex items-center gap-2.5 min-h-[44px] min-w-0 flex-1 pr-1 text-left active:scale-[0.98] transition-transform"
                >
                  <MemberAvatar
                    name={currentMember.name}
                    avatarUrl={currentMember.avatar_url}
                    size="md"
                    highlight
                  />
                  <span className="min-w-0">
                    <span className="block text-[17px] font-semibold leading-tight tracking-[-0.015em] text-[var(--text)] truncate">
                      {activePageTitle}
                    </span>
                    <span className="block text-[12px] tabular-nums text-[var(--text-secondary)] truncate">
                      {formatShortDate(data.todayIST)} · Luxe
                    </span>
                  </span>
                </button>
              )}

              <div className="hidden md:flex items-center gap-2 text-xs tabular-nums text-[var(--text-secondary)] shrink-0">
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
              <IconButton
                variant="secondary"
                size="md"
                label="Toggle search"
                aria-expanded={mobileSearchOpen}
                icon={<Icon icon={Search} />}
                onClick={() => {
                  const next = !mobileSearchOpen;
                  setMobileSearchOpen(next);
                  if (next) {
                    setTimeout(() => mobileSearchRef.current?.focus(), 40);
                  }
                }}
                className="sm:hidden"
              />

              {pushPermission !== "unsupported" && !pushSubscribed && (
                <Button
                  variant="secondary"
                  size="sm"
                  label="Enable push"
                  icon={<Icon icon={BellRing} />}
                  tooltip="Enable browser and mobile lock-screen alerts"
                  clickAction={enableWebPush}
                  className="hidden sm:inline-flex"
                />
              )}

              <div ref={bellWrapRef} className="relative">
                <IconButton
                  variant="secondary"
                  size="md"
                  label="Notifications"
                  aria-expanded={bellOpen}
                  icon={<Icon icon={Bell} />}
                  onClick={() => setBellOpen((o) => !o)}
                />
                {unreadCount > 0 && (
                  <span className="pointer-events-none absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-[6px] bg-[var(--danger)] text-white text-[11px] tabular-nums font-medium flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}

                <AnimatePresence>
                  {bellOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.14 } }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: "top right" }}
                      className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+4rem)] sm:top-auto sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-96 z-50"
                    >
                      <LiquidGlass
                        radius={14}
                        bevelDepth={10}
                        scale={20}
                        aberration={1}
                        frost={1.4}
                        tint={0.04}
                        className="border border-[var(--border-strong)] shadow-[var(--shadow-popover)]"
                        style={{ backgroundColor: "rgba(18, 18, 22, 0.94)" }}
                      >
                        <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between">
                          <span className="text-xs font-medium">
                            Alerts ({unreadCount} unread)
                          </span>
                          {unreadCount > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              label="Mark all read"
                              icon={<Icon icon={CheckCheck} />}
                              onClick={markAllNotificationsRead}
                            />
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
                                className={`w-full text-left px-4 py-3 hover:bg-[var(--bg-hover)] transition-colors flex items-start gap-2.5 ${!n.is_read ? "bg-[var(--surface-2)]/65" : ""
                                  }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${!n.is_read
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
                      </LiquidGlass>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {isLeader && (
                <Button
                  variant="primary"
                  size="md"
                  label="New task"
                  icon={<Icon icon={Plus} />}
                  onClick={() => openCreateTaskModal()}
                  className="hidden md:inline-flex"
                />
              )}
            </div>
          </div>

          {mobileSearchOpen && (
            <div className="sm:hidden px-3.5 pb-3 pointer-events-auto">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  ref={mobileSearchRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks or people"
                  className="w-full min-h-[44px] rounded-[10px] pl-9 pr-11 py-2 text-base sm:text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
                {searchQuery && (
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label="Clear search"
                    icon={<Icon icon={X} />}
                    onClick={() => setSearchQuery("")}
                    className="absolute right-0.5 top-1/2 -translate-y-1/2"
                  />
                )}
              </div>
            </div>
          )}
        </header>

        <main
          id="main-content"
          className="flex-1 p-3.5 pb-6 sm:p-8 max-w-[1360px] w-full mx-auto"
        >
          {children}
        </main>
      </div>

      {/* Mobile Floating Action Button (Thumb Zone) */}
      {isLeader && (
        <div className="md:hidden fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30">
          <Button
            variant="primary"
            size="lg"
            elevation="med"
            label="New task"
            icon={<Icon icon={Plus} />}
            onClick={() => openCreateTaskModal()}
            className="rounded-full shadow-xl"
          />
        </div>
      )}

      {/* Mobile Account & Quick Menu Bottom Sheet */}
      <AnimatePresence>
        {mobileMenuOpen && currentMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-[4px]"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Account and workspace menu"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full"
            >
              <LiquidGlass
                radius={24}
                bevelDepth={14}
                scale={34}
                aberration={3}
                frost={0.85}
                tint={0.08}
                className="max-h-[86dvh] overflow-y-auto text-[#FAFAFA] border-t border-white/[0.18] shadow-2xl"
                style={{ backgroundColor: "rgba(10, 10, 12, 0.68)" }}
                contentClassName="px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5"
              >
                <div
                  aria-hidden="true"
                  className="w-10 h-1 rounded-full bg-white/25 mx-auto"
                />

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar
                      name={currentMember.name}
                      avatarUrl={currentMember.avatar_url}
                      size="lg"
                      highlight
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {currentMember.name}
                      </p>
                      <p className="text-xs text-white/60 truncate">
                        {currentMember.role} · {currentMember.department}
                      </p>
                    </div>
                  </div>
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label="Close menu"
                    icon={<Icon icon={X} />}
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-white/75 hover:bg-white/10 hover:text-white"
                  />
                </div>

                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between rounded-[14px] px-3.5 py-3 bg-white/[0.06] border border-white/[0.1] text-xs font-medium text-white hover:bg-white/[0.1] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon icon={User} size="sm" />
                    <span>Profile &amp; choose avatar</span>
                  </span>
                  <span className="text-[11px] text-white/55">Edit</span>
                </Link>

                {isLeader && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/automation"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`rounded-[14px] p-3.5 border transition-colors ${pathname === "/automation"
                        ? "bg-white/[0.14] border-white/25 text-white"
                        : "bg-white/[0.05] border-white/[0.1] text-white/85"
                        }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <Icon icon={Zap} size="sm" />
                        <span>Automation</span>
                      </div>
                      <p className="text-[11px] text-white/55 mt-1">
                        Daily digest &amp; rules
                      </p>
                    </Link>

                    <Link
                      href="/analytics"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`rounded-[14px] p-3.5 border transition-colors ${pathname === "/analytics"
                        ? "bg-white/[0.14] border-white/25 text-white"
                        : "bg-white/[0.05] border-white/[0.1] text-white/85"
                        }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <Icon icon={BarChart3} size="sm" />
                        <span>Analytics</span>
                      </div>
                      <p className="text-[11px] text-white/55 mt-1">
                        Graphs &amp; sales pulse
                      </p>
                    </Link>
                  </div>
                )}

                {nextFestival && (
                  <Link
                    href="/festivals"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block rounded-[14px] bg-white/[0.05] border border-white/[0.1] p-3.5"
                  >
                    <p className="text-[11px] text-white/60 font-medium">
                      Upcoming festival
                    </p>
                    <p className="text-sm font-medium mt-0.5">
                      {nextFestival.festival.festival_name}
                    </p>
                    <p className="text-xs text-white/55 tabular-nums mt-0.5">
                      {nextFestival.daysToPrep <= 0
                        ? `${nextFestival.daysLeft} days to launch`
                        : `Prep starts in ${nextFestival.daysToPrep} days`}
                    </p>
                  </Link>
                )}

                {pushPermission !== "unsupported" && !pushSubscribed && (
                  <Button
                    variant="primary"
                    size="md"
                    width="100%"
                    label="Enable push alerts"
                    icon={<Icon icon={BellRing} />}
                    clickAction={async () => {
                      await enableWebPush();
                      setMobileMenuOpen(false);
                    }}
                    className="bg-white text-[#09090A] hover:bg-white/90"
                  />
                )}

                <div className="pt-3 border-t border-white/[0.1] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-white/70 truncate">
                      {currentMember.email}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="md"
                    label="Sign out"
                    icon={<Icon icon={LogOut} />}
                    clickAction={handleSignOut}
                    className="shrink-0 text-white/85 hover:text-white hover:bg-white/10"
                  />
                </div>
              </LiquidGlass>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Floating Waterline Liquid Glass Bottom Nav */}
      <div className="md:hidden fixed bottom-[max(0.6rem,env(safe-area-inset-bottom))] inset-x-2 z-40 flex justify-center pointer-events-none">
        <LiquidNavbar
          items={liquidMobileItems}
          active={activeMobileTabIndex}
          tone="dark"
          className="pointer-events-auto w-full max-w-[440px]"
          onChange={(_idx, item) => {
            if (item.href) router.push(item.href);
          }}
        />
      </div>

      <TaskDrawer />
      <CreateTaskModal />
    </div>
  );
}
