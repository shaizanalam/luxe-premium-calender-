"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { ShieldAlert, LogOut, Copy, Check } from "lucide-react";

export function PendingInviteScreen({
  email,
  inactive,
}: {
  email: string | null;
  inactive?: boolean;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  const ownerSql = `INSERT INTO public.team_members (name, email, department, role, active)
VALUES ('Owner', '${email ?? "you@luxepremium.in"}', 'Management', 'Owner', true)
ON CONFLICT (email) DO UPDATE SET role = 'Owner', active = true;`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(ownerSql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-6 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-lg atelier-panel rounded-[10px] p-6 sm:p-8 text-center space-y-4">
        <div className="w-10 h-10 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-5 h-5" strokeWidth={1.5} />
        </div>
        <h1 className="font-display text-2xl font-medium">
          {inactive
            ? "Account deactivated"
            : "Access pending"}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {inactive
            ? `Your member profile (${email ?? "unknown"}) is currently marked inactive in Luxe Calendar.`
            : `You are signed in as ${email ?? "your email"}. Ask an Owner or Manager to add your email in the team directory, or promote yourself as owner below:`}
        </p>

        {!inactive && (
          <div className="text-left rounded-[10px] border border-[var(--border-hairline)] overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-xs">
              <span className="text-[var(--text-secondary)]">
                Promote to Owner SQL
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-[var(--status-ok)]" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 text-[11px] font-mono overflow-x-auto bg-[var(--bg-surface)]">
              {ownerSql}
            </pre>
          </div>
        )}

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center justify-center gap-2 rounded-[6px] px-4 py-2 text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} /> Sign out and switch account
        </button>
      </div>
    </div>
  );
}
