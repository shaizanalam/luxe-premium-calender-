import { sendNotification, setVapidDetails } from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotificationType, TeamMember } from "@/lib/types";
import { getTodayIST } from "@/lib/date";
import { isWebPushConfigured } from "@/lib/supabase/config";

export interface DispatchNotificationInput {
  recipientIds: string[];
  type: NotificationType;
  title: string;
  body: string;
  linkUrl?: string;
  relatedTaskId?: string | null;
  relatedFestivalId?: string | null;
  jobType?:
    | "festival_10d_reminder"
    | "festival_task_generation"
    | "overdue_digest"
    | "task_assigned_alert";
  targetId?: string | null;
  broadcastWebhook?: boolean;
  sendEmailDigest?: boolean;
}

export interface DispatchResult {
  inAppSent: number;
  webPushSent: number;
  telegramSent: number;
  webhookSent: boolean;
  emailSent: number;
  errors: string[];
}

function configureWebPush(): boolean {
  if (!isWebPushConfigured()) return false;
  setVapidDetails(
    process.env.VAPID_SUBJECT!,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  return true;
}

export async function dispatchNotifications(
  supabaseAdmin: SupabaseClient,
  input: DispatchNotificationInput
): Promise<DispatchResult> {
  const uniqueIds = Array.from(new Set(input.recipientIds.filter(Boolean)));
  const result: DispatchResult = {
    inAppSent: 0,
    webPushSent: 0,
    telegramSent: 0,
    webhookSent: false,
    emailSent: 0,
    errors: [],
  };

  if (uniqueIds.length === 0) {
    return result;
  }

  const today = getTodayIST();

  // 1. Always deliver Free In-App Notifications (Realtime)
  const inAppRows = uniqueIds.map((recipientId) => ({
    recipient_id: recipientId,
    type: input.type,
    title: input.title,
    body: input.body,
    link_url: input.linkUrl ?? "/",
    related_task_id: input.relatedTaskId ?? null,
    related_festival_id: input.relatedFestivalId ?? null,
  }));

  const { error: inAppError } = await supabaseAdmin
    .from("notifications")
    .insert(inAppRows);

  if (inAppError) {
    result.errors.push(`In-app insert failed: ${inAppError.message}`);
  } else {
    result.inAppSent = inAppRows.length;
  }

  // 2. Deliver Free Browser / PWA Web Push Notifications (VAPID)
  if (configureWebPush()) {
    const { data: subs, error: subErr } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, member_id, endpoint, p256dh, auth")
      .in("member_id", uniqueIds);

    if (subErr) {
      result.errors.push(`Web Push lookup failed: ${subErr.message}`);
    } else if (subs && subs.length > 0) {
      const payload = JSON.stringify({
        title: input.title,
        body: input.body,
        url: input.linkUrl ?? "/",
        tag: `${input.type}-${input.targetId ?? "general"}`,
      });

      const expiredIds: string[] = [];
      await Promise.all(
        subs.map(async (sub) => {
          try {
            await sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payload
            );
            result.webPushSent += 1;
          } catch (err: unknown) {
            const statusCode =
              typeof err === "object" && err !== null && "statusCode" in err
                ? (err as { statusCode?: number }).statusCode
                : undefined;
            if (statusCode === 404 || statusCode === 410) {
              expiredIds.push(sub.id);
            } else {
              const message =
                err instanceof Error ? err.message : "Unknown push error";
              result.errors.push(`Web Push failed: ${message}`);
            }
          }
        })
      );

      if (expiredIds.length > 0) {
        await supabaseAdmin
          .from("push_subscriptions")
          .delete()
          .in("id", expiredIds);
      }
    }
  }

  // 3. Optional $0 Telegram Bot API
  const tgToken = process.env.TELEGRAM_BOT_TOKEN;
  if (tgToken) {
    const { data: members } = await supabaseAdmin
      .from("team_members")
      .select("id, name, telegram_chat_id")
      .in("id", uniqueIds);

    const chatIds = new Set<string>(
      (members ?? [])
        .map((m) => (m as Pick<TeamMember, "telegram_chat_id">).telegram_chat_id)
        .filter((id): id is string => Boolean(id))
    );
    if (input.broadcastWebhook && process.env.TELEGRAM_TEAM_CHAT_ID) {
      chatIds.add(process.env.TELEGRAM_TEAM_CHAT_ID);
    }

    for (const chatId of chatIds) {
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${tgToken}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: chatId,
              text: `*${input.title}*\n${input.body}`,
              parse_mode: "Markdown",
            }),
          }
        );
        if (!res.ok) {
          result.errors.push(`Telegram HTTP ${res.status}`);
        } else {
          result.telegramSent += 1;
        }
      } catch (err) {
        result.errors.push(
          `Telegram error: ${err instanceof Error ? err.message : "unknown"}`
        );
      }
    }
  }

  // 4. Optional $0 Discord / Slack Webhook
  const webhookUrl = process.env.TEAM_WEBHOOK_URL;
  if (input.broadcastWebhook && webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `**${input.title}**\n${input.body}`,
          text: `*${input.title}*\n${input.body}`,
        }),
      });
      if (!res.ok) {
        result.errors.push(`Webhook HTTP ${res.status}`);
      } else {
        result.webhookSent = true;
      }
    } catch (err) {
      result.errors.push(
        `Webhook error: ${err instanceof Error ? err.message : "unknown"}`
      );
    }
  }

  // 5. Optional Free-Tier Resend Email
  const resendKey = process.env.RESEND_API_KEY;
  const resendFrom = process.env.RESEND_FROM_EMAIL;
  if (input.sendEmailDigest && resendKey && resendFrom) {
    const { data: members } = await supabaseAdmin
      .from("team_members")
      .select("email, name")
      .in("id", uniqueIds);

    for (const m of members ?? []) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: resendFrom,
            to: [m.email],
            subject: input.title,
            text: `Hi ${m.name},\n\n${input.body}\n\nOpen Luxe Calendar: ${
              process.env.NEXT_PUBLIC_APP_URL ?? ""
            }${input.linkUrl ?? "/"}`,
          }),
        });
        if (res.ok) {
          result.emailSent += 1;
        } else {
          result.errors.push(`Resend HTTP ${res.status}`);
        }
      } catch (err) {
        result.errors.push(
          `Resend error: ${err instanceof Error ? err.message : "unknown"}`
        );
      }
    }
  }

  // 6. Audit Log & Owner Failure Notification (PDF Section 8)
  if (input.jobType) {
    const hasHardError = result.inAppSent === 0 && result.errors.length > 0;
    await supabaseAdmin.from("automation_logs").insert({
      run_date: today,
      job_type: input.jobType,
      target_id: input.targetId ?? null,
      channel: [
        "in_app",
        result.webPushSent > 0 ? "web_push" : null,
        result.telegramSent > 0 ? "telegram" : null,
        result.webhookSent ? "webhook" : null,
        result.emailSent > 0 ? "email" : null,
      ]
        .filter(Boolean)
        .join("+"),
      status: hasHardError ? "failed" : "success",
      details: {
        inAppSent: result.inAppSent,
        webPushSent: result.webPushSent,
        telegramSent: result.telegramSent,
        webhookSent: result.webhookSent,
        emailSent: result.emailSent,
        warnings: result.errors,
      },
      error_message:
        result.errors.length > 0 ? result.errors.join("; ") : null,
    });

    if (result.errors.length > 0 && input.type !== "system_alert") {
      const { data: owners } = await supabaseAdmin
        .from("team_members")
        .select("id")
        .eq("role", "Owner")
        .eq("active", true);

      if (owners && owners.length > 0) {
        await supabaseAdmin.from("notifications").insert(
          owners.map((o) => ({
            recipient_id: o.id,
            type: "system_alert" as const,
            title: "Automation Delivery Warning",
            body: `Job ${input.jobType} encountered channel issue: ${result.errors[0]}`,
            link_url: "/automation",
          }))
        );
      }
    }
  }

  return result;
}
