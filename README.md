# Luxe Calendar — Luxe Premium Operations & Campaign Hub

**Luxe Calendar** is a daily team operations dashboard, multi-view progress tracker, and automated 10-day festival campaign hub built for **Luxe Premium** (*Watches · Eyewear · Handbags · Belts*) using **Next.js (App Router)**, **Tailwind CSS**, **Supabase (Postgres, Auth, Realtime, Strict RLS)**, and **Vercel Cron**.

## Features Implemented
- **Strict Database-Level Permissions**: Active team members view all tasks for full visibility, while `Team Member` users can update only `status` and `completed_on` on their own assigned tasks (enforced via PostgreSQL RLS + `guard_task_update()` trigger). `Owner` & `Manager` roles manage tasks, festivals, templates, and the team directory.
- **Today-First Workspace (`/`)**: Auto-filtered to today's date in `Asia/Kolkata` (`IST`), grouped by assigned person (with your own tasks pinned first), topped with a 4-card Owner KPI bar (`Due Today`, `In Progress`, `Completed`, `Overdue`).
- **Multi-View Progress Tracker (`/tasks`)**: Instant switching between `Upcoming (7d)`, `All Calendar` (monthly grid), `Person Board`, `Department Board`, `In Progress`, `Completed`, and `Overdue`, plus department/priority/person/festival filters.
- **Festival Calendar & 7-Step Automation (`/festivals`)**: Generated `prep_start_date = festival_date - 10` column, countdown badges, and automated 7-step campaign checklist generation (`-10d, -9d, -7d, -5d, -3d, -1d, 0d`).
- **\$0/Month Notification Stack (`/automation`)**: Replaces paid Make + WhatsApp API workflows ($0 / month for team digests and reminders):
  - **In-App Realtime Bell & Toast Alerts** (Supabase Realtime, \$0 / month)
  - **Free Browser / Mobile PWA Web Push** (W3C VAPID `web-push`, \$0 / month)
  - Optional `$0` adapters: set `TELEGRAM_BOT_TOKEN` in `.env.local` for Telegram Bot API (`$0 unlimited`), `TEAM_WEBHOOK_URL` for Discord/Slack Webhook (`$0 / month`), or `RESEND_API_KEY` for Resend Email (`$0`, up to 3,000/mo), plus 1-click WhatsApp Web (`wa.me`) nudges.

## Quick Setup
1. Copy `.env.example` to `.env.local` and fill in your Supabase URL, Anon Key, Service Role Key, and `CRON_SECRET`.
2. Generate free VAPID Web Push keys:
   ```bash
   npx web-push generate-vapid-keys
   ```
   Paste `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` into `.env.local`.
3. In your **Supabase SQL Editor**, run `supabase/schema.sql`, then `supabase/seed.sql`.
4. Start the app locally:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) and register/sign in with your Owner email.

## Verification Commands
```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
