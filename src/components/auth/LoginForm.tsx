"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Lock, Mail, CalendarRange, ShieldCheck } from "lucide-react";
import { Segmented } from "@/components/ui/Controls";

export function LoginForm({ initialError }: { initialError?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "magic">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = createBrowserSupabaseClient();

      if (mode === "magic") {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (otpErr) throw otpErr;
        setNotice("Magic login link sent. Check your inbox to open Luxe Calendar.");
      } else if (mode === "signup") {
        const { error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim() || email.split("@")[0] },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (signUpErr) throw signUpErr;
        setNotice(
          "Account created. If email confirmation is enabled in Supabase, confirm your email or sign in now."
        );
        router.refresh();
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInErr) throw signInErr;
        router.push("/");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-12 bg-[var(--bg-canvas)]">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 bg-[var(--sidebar)] text-[#E6E1D3] relative overflow-hidden">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <span className="w-8 h-8 rounded-[6px] bg-white/10 border border-[#B8935A]/45 text-[#B8935A] flex items-center justify-center font-display font-medium text-base">
              L
            </span>
            <p className="font-display text-lg text-[#E6E1D3]">
              Luxe Calendar
            </p>
          </div>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <h1 className="font-display text-4xl font-medium leading-[1.08]">
            Daily clarity across watches, leather and eyewear
          </h1>
          <p className="text-sm text-[#E6E1D3]/75 leading-relaxed">
            Built for our studio and storefront team to track daily deliverables,
            clear task ownership, and ten-day festival launch windows.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            <div className="flex items-start gap-3 rounded-[10px] bg-white/[0.06] border border-[#E6E1D3]/12 p-4">
              <ShieldCheck
                className="w-4 h-4 text-[#B8935A] mt-0.5 shrink-0"
                strokeWidth={1.5}
              />
              <div className="text-xs leading-relaxed text-[#E6E1D3]/80">
                <span className="font-medium text-[#E6E1D3] block">
                  Clear ownership
                </span>
                Everyone sees the shared schedule while edits stay tied to the
                assigned owner.
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-[10px] bg-white/[0.06] border border-[#E6E1D3]/12 p-4">
              <CalendarRange
                className="w-4 h-4 text-[#B8935A] mt-0.5 shrink-0"
                strokeWidth={1.5}
              />
              <div className="text-xs leading-relaxed text-[#E6E1D3]/80">
                <span className="font-medium text-[#E6E1D3] block">
                  Ten-day campaign timeline
                </span>
                Prep starts 10 days before every festival drop with scheduled prep
                tasks and morning reminders.
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#E6E1D3]/55">
          Luxe Atelier
        </p>
      </div>

      {/* Right Auth Card */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty(
              "--mx",
              `${Math.round(e.clientX - rect.left)}px`
            );
            e.currentTarget.style.setProperty(
              "--my",
              `${Math.round(e.clientY - rect.top)}px`
            );
          }}
          className="w-full max-w-md atelier-panel rounded-[10px] p-6 sm:p-8 space-y-6"
        >
          <div>
            <div className="lg:hidden inline-flex items-center gap-2 mb-4">
              <span className="w-7 h-7 rounded-[6px] bg-[var(--sidebar)] border border-[#B8935A]/45 text-[#B8935A] flex items-center justify-center font-display font-medium text-sm">
                L
              </span>
              <span className="font-display text-base">Luxe Calendar</span>
            </div>
            <h2 className="font-display text-2xl font-medium">
              {mode === "signin"
                ? "Sign in to workspace"
                : mode === "signup"
                ? "Activate team account"
                : "Email magic link"}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Use the email registered in your Luxe Premium team directory
            </p>
          </div>

          <Segmented
            items={[
              { id: "signin", label: "Password" },
              { id: "magic", label: "Magic link" },
              { id: "signup", label: "Register" },
            ]}
            value={mode}
            onChange={(id) => {
              setMode(id);
              setError(null);
              setNotice(null);
            }}
            label="Sign-in mode"
            tabs
          />

          {error && (
            <div className="rounded-[6px] px-3.5 py-2.5 text-xs bg-[var(--danger-soft)] border border-[var(--danger)]/30 text-[var(--danger-text)]">
              {error}
            </div>
          )}

          {notice && (
            <div className="rounded-[6px] px-3.5 py-2.5 text-xs bg-[var(--status-ok-soft)] border border-[var(--status-ok)]/30 text-[var(--status-ok)]">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Vikram Malhotra"
                  className="w-full rounded-[6px] px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Work email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3" strokeWidth={1.5} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@luxepremium.in"
                  className="w-full rounded-[6px] pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            {mode !== "magic" && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3" strokeWidth={1.5} />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-[6px] pl-10 pr-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[6px] px-4 py-2.5 text-sm font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.99] transition-[background-color,transform] disabled:opacity-60"
            >
              {loading
                ? "Signing in"
                : mode === "magic"
                ? "Send magic link"
                : mode === "signup"
                ? "Create account"
                : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
