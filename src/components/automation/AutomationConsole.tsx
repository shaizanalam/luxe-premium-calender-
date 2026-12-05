"use client";

import { useState } from "react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { canManageWorkspace } from "@/lib/permissions";
import { formatShortDate } from "@/lib/date";
import type { AutomationLog } from "@/lib/types";
import {
  BellRing,
  CheckCircle2,
  Play,
  Radio,
  Smartphone,
  XCircle,
} from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Icon as AstryxIcon } from "@astryxdesign/core/Icon";

const JOB_LABELS: Record<string, string> = {
  festival_10d_reminder: "Festival reminder",
  festival_reminder: "Festival reminder",
  festival_task_generation: "Prep tasks created",
  overdue_digest: "Overdue digest",
  task_assigned_alert: "Task notification",
  manual_check: "Manual check",
};

function formatAutomationDetails(log: AutomationLog): string {
  if (log.error_message) return log.error_message;
  const d = (log.details ?? {}) as Record<string, unknown>;

  if (typeof d.message === "string" && d.message.trim()) {
    return d.message;
  }

  if (log.job_type === "festival_10d_reminder") {
    const fest =
      typeof d.festival_name === "string" ? d.festival_name : "upcoming festival";
    const days = typeof d.days_before === "number" ? d.days_before : 10;
    return `${days}-day festival prep reminder sent for ${fest}`;
  }

  if (log.job_type === "festival_task_generation") {
    const fest =
      typeof d.festival_name === "string" ? d.festival_name : "festival";
    const count = typeof d.created_count === "number" ? d.created_count : 0;
    return `Generated ${count} prep ${count === 1 ? "task" : "tasks"} for ${fest}`;
  }

  const inAppSent = typeof d.inAppSent === "number" ? d.inAppSent : 0;
  const webPushSent = typeof d.webPushSent === "number" ? d.webPushSent : 0;

  if (inAppSent > 0 || webPushSent > 0) {
    const parts: string[] = [];
    if (inAppSent > 0) {
      parts.push(`${inAppSent} in-app ${inAppSent === 1 ? "alert" : "alerts"}`);
    }
    if (webPushSent > 0) {
      parts.push(
        `${webPushSent} device push ${webPushSent === 1 ? "alert" : "alerts"}`
      );
    }
    const prefix =
      log.job_type === "overdue_digest"
        ? "Overdue summary sent: "
        : log.job_type === "task_assigned_alert"
          ? "Task alert sent: "
          : "Sent ";
    return `${prefix}${parts.join(" and ")}`;
  }

  if (log.job_type === "overdue_digest") {
    return "Checked overdue tasks — no alerts needed";
  }

  return "Completed check — no new alerts needed";
}

export function AutomationConsole() {
  const {
    data,
    logs,
    pushPermission,
    pushSubscribed,
    enableWebPush,
    runAutomationNow,
  } = useWorkspace();

  const isLeader = canManageWorkspace(data.currentMember);
  const [running, setRunning] = useState(false);

  if (!isLeader) {
    return null;
  }

  const handleRunNow = async () => {
    setRunning(true);
    await runAutomationNow();
    setRunning(false);
  };

  const channels = [
    {
      name: "In-app alerts",
      active: data.channelsStatus.inApp,
      desc: "Instant live alert bell and notifications tray while working in the workspace",
      icon: Radio,
    },
    {
      name: "Device push alerts",
      active: data.channelsStatus.webPush,
      desc: "Desktop and mobile lock-screen notifications when installed or enabled",
      icon: Smartphone,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="type-page-title text-[var(--text-primary)]">
            Automation &amp; alerts
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-[65ch]">
            Daily morning checks run at 8:00 AM IST for upcoming festival prep
            windows and overdue follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pushPermission !== "unsupported" && !pushSubscribed && (
            <Button
              variant="secondary"
              size="md"
              label="Enable push on this device"
              icon={<AstryxIcon icon={BellRing} />}
              clickAction={enableWebPush}
            />
          )}
          {isLeader && (
            <Button
              variant="primary"
              size="md"
              label={running ? "Running check" : "Run check now"}
              isLoading={running}
              icon={<AstryxIcon icon={Play} />}
              onClick={handleRunNow}
            />
          )}
        </div>
      </div>

      {/* Quiet Channels List */}
      <section className="atelier-panel rounded-[10px] divide-y divide-[var(--border-hairline)]">
        {channels.map((ch) => {
          const Icon = ch.icon;
          return (
            <div
              key={ch.name}
              className="px-4 py-3.5 flex items-center justify-between gap-4"
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <Icon
                  className="w-4 h-4 text-[var(--text-muted)] mt-0.5 sm:mt-0 shrink-0"
                  strokeWidth={1.5}
                />
                <div className="min-w-0">
                  <h2 className="text-sm font-medium text-[var(--text-primary)]">
                    {ch.name}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {ch.desc}
                  </p>
                </div>
              </div>
              <span
                className={`text-xs shrink-0 ${
                  ch.active
                    ? "font-medium text-[var(--status-ok)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {ch.active ? "Connected" : "Not configured"}
              </span>
            </div>
          );
        })}
      </section>

      {/* Automation Run History */}
      <section className="atelier-panel rounded-[10px] overflow-hidden">
        <div className="px-4 py-3 bg-[var(--surface-2)]">
          <h2 className="text-sm font-medium">Execution history</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {isLeader
              ? "Tracks 10-day festival reminders, prep task creation, and overdue digests"
              : "Run history is visible to workspace owners and managers"}
          </p>
        </div>

        {!isLeader ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            Sign in as an Owner or Manager to inspect run history
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
            No runs yet. Run the check now to test.
          </div>
        ) : (
          <>
            {/* Mobile Log List */}
            <div className="md:hidden divide-y divide-[var(--border-hairline)]">
              {logs.map((log) => (
                <div key={`mob-${log.id}`} className="p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--text-primary)]">
                      {JOB_LABELS[log.job_type] ?? log.job_type}
                    </span>
                    {log.status === "success" ? (
                      <span className="inline-flex items-center gap-1 text-[var(--status-ok)] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Sent
                      </span>
                    ) : log.status === "failed" ? (
                      <span className="inline-flex items-center gap-1 text-[var(--danger-text)] font-medium">
                        <XCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Failed
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">Skipped</span>
                    )}
                  </div>
                  <p className="text-[11px] tabular-nums text-[var(--text-muted)]">
                    {formatShortDate(log.run_date)} via {log.channel}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] break-words">
                    {formatAutomationDetails(log)}
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">Check</th>
                    <th className="px-4 py-2.5 font-medium">Channel</th>
                    <th className="px-4 py-2.5 font-medium">Result</th>
                    <th className="px-4 py-2.5 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[var(--bg-hover)]/40">
                      <td className="px-4 py-2.5 tabular-nums whitespace-nowrap text-[var(--text-secondary)]">
                        {formatShortDate(log.run_date)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[var(--text-primary)] whitespace-nowrap">
                        {JOB_LABELS[log.job_type] ?? log.job_type}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)] whitespace-nowrap">
                        {log.channel}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {log.status === "success" ? (
                          <span className="inline-flex items-center gap-1 text-[var(--status-ok)] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Sent
                          </span>
                        ) : log.status === "failed" ? (
                          <span className="inline-flex items-center gap-1 text-[var(--danger-text)] font-medium">
                            <XCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Failed
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">
                            Skipped
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)] max-w-md whitespace-normal leading-snug">
                        {formatAutomationDetails(log)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
