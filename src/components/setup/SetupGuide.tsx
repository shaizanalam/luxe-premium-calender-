"use client";

import { useState } from "react";
import { Check, Copy, Database, KeyRound, BellRing, Terminal } from "lucide-react";

const ENV_SNIPPET = `NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY

NEXT_PUBLIC_VAPID_PUBLIC_KEY=YOUR_PUBLIC_VAPID_KEY
VAPID_PRIVATE_KEY=YOUR_PRIVATE_VAPID_KEY
VAPID_SUBJECT=mailto:admin@luxepremium.in

CRON_SECRET=replace-with-random-secret
NEXT_PUBLIC_APP_TIMEZONE=Asia/Kolkata`;

export function SetupGuide({ mode = "env" }: { mode?: "env" | "schema" }) {
  const [copied, setCopied] = useState(false);
  const isSchemaMode = mode === "schema";

  const handleCopy = async () => {
    await navigator.clipboard.writeText(ENV_SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-8 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-3xl atelier-panel rounded-[10px] p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-medium">
              {isSchemaMode
                ? "Run database schema in Supabase SQL Editor"
                : "Connect Supabase to launch Luxe Calendar"}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1.5 max-w-[65ch]">
              {isSchemaMode
                ? "Run supabase/schema.sql and supabase/seed.sql in your Supabase SQL Editor, then refresh this page."
                : "Complete these 3 setup steps to connect your Supabase project."}
            </p>
          </div>
          <span className="inline-flex items-center rounded-[6px] px-2.5 py-1 text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
            {isSchemaMode ? "SQL setup pending" : "Env setup needed"}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl p-4 bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <Database className="w-5 h-5 text-[var(--accent)] mb-2" strokeWidth={1.6} />
            <h2 className="text-sm font-semibold">1. Run schema.sql</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Paste and run <code className="font-mono">supabase/schema.sql</code>{" "}
              in your Supabase SQL Editor to create tables, triggers, and RLS.
            </p>
          </div>

          <div className="rounded-xl p-4 bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <BellRing className="w-5 h-5 text-[var(--accent)] mb-2" strokeWidth={1.6} />
            <h2 className="text-sm font-semibold">2. Run seed.sql</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Paste and run <code className="font-mono">supabase/seed.sql</code>{" "}
              (update <code className="font-mono">owner@luxepremium.in</code> to
              your email first if preferred).
            </p>
          </div>

          <div className="rounded-xl p-4 bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <KeyRound className="w-5 h-5 text-[var(--accent)] mb-2" strokeWidth={1.6} />
            <h2 className="text-sm font-semibold">
              {isSchemaMode ? "3. Refresh & Sign Up" : "3. Add .env.local"}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              {isSchemaMode
                ? "Reload this page to open the login screen and sign up with your Owner email."
                : "Save your keys in .env.local and restart npm run dev."}
            </p>
          </div>
        </div>

        {!isSchemaMode && (
          <div className="rounded-xl border border-[var(--border-hairline)] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)]">
              <span className="flex items-center gap-2 text-xs font-mono text-[var(--text-secondary)]">
                <Terminal className="w-3.5 h-3.5" /> .env.local template
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] active:scale-[0.98] transition-[border-color,transform]"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--text-primary)]" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono overflow-x-auto leading-relaxed text-[var(--text-primary)] bg-[var(--bg-surface)]">
              {ENV_SNIPPET}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
