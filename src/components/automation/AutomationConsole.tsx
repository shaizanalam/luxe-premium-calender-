"use client";

import { useState } from "react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { canManageWorkspace } from "@/lib/permissions";
import { formatShortDate } from "@/lib/date";
import {
  BellRing,
  CheckCircle2,
  Mail,
  Play,
  Radio,
  Send,
  Smartphone,
  Webhook,
  XCircle,
} from "lucide-react";

const JOB_LABELS: Record<string, string> = {
  festival_10d_reminder: "Festival reminder",
  festival_reminder: "Festival reminder",
  festival_task_generation: "Prep tasks created",
  overdue_digest: "Overdue digest",
  task_assigned_alert: "Task notification",
  manual_check: "Manual check",
};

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
    {
      name: "Telegram bot",
      active: data.channelsStatus.telegram,
      desc: "Sends morning digests directly to your Telegram chat when configured",
      icon: Send,
    },
    {
      name: "Team chat webhook",
      active: data.channelsStatus.webhook,
      desc: "Posts 8:00 AM summaries to your Slack or Discord channel when configured",
      icon: Webhook,
    },
    {
      name: "Email digest",
      active: data.channelsStatus.resend,
      desc: "Daily overdue summary emailed to workspace owners when configured",
      icon: Mail,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium">
            Automation &amp; alerts
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-[65ch]">
            Daily morning checks run at 8:00 AM IST for upcoming festival prep
            windows and overdue follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pushPermission !== "unsupported" && !pushSubscribed && (
            <button
              type="button"
              onClick={enableWebPush}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-colors min-h-[38px] sm:min-h-[34px]"
            >
              <BellRing className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.5} />
              Enable push on this device
            </button>
          )}
          {isLeader && (
            <button
              type="button"
              disabled={running}
              onClick={handleRunNow}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] text-xs font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] transition-[background-color,transform] disabled:opacity-60 min-h-[38px] sm:min-h-[34px]"
            >
              <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
              {running ? "Running check" : "Run check now"}
            </button>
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
                    {log.error_message || JSON.stringify(log.details)}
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
                      <td className="px-4 py-2.5 text-[var(--text-secondary)] max-w-md truncate">
                        {log.error_message || JSON.stringify(log.details)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {isLeader && (
        <details className="text-xs text-[var(--text-muted)]">
          <summary className="cursor-pointer hover:text-[var(--text-secondary)] select-none">
            Channel configuration reference (for workspace administrators)
          </summary>
          <p className="mt-2 pl-3 border-l border-[var(--border-hairline)] leading-relaxed">
            Optional external channels read environment settings on the server:
            set{" "}
            <code className="font-mono text-[var(--text-secondary)]">
              TELEGRAM_BOT_TOKEN
            </code>{" "}
            for Telegram digests,{" "}
            <code className="font-mono text-[var(--text-secondary)]">
              TEAM_WEBHOOK_URL
            </code>{" "}
            for Slack/Discord chat alerts, and{" "}
            <code className="font-mono text-[var(--text-secondary)]">
              RESEND_API_KEY
            </code>{" "}
            for owner email summaries.
          </p>
        </details>
      )}
    </div>
  );
}
