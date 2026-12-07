"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Lock, Mail, CalendarRange, ShieldCheck } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";

export function LoginForm({ initialError }: { initialError?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInErr) throw signInErr;
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-12 bg-[var(--bg-canvas)]">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 bg-[var(--sidebar)] text-[#FAFAFA] border-r border-white/[0.08] relative overflow-hidden">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <span className="w-8 h-8 rounded-[6px] bg-white/[0.08] border border-white/25 text-white flex items-center justify-center font-display font-medium text-base">
              L
            </span>
            <p className="font-display text-lg text-[#FAFAFA]">
              Luxe Calendar
            </p>
          </div>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <h1 className="font-display text-4xl font-medium leading-[1.08]">
            Daily clarity across watches, leather and eyewear
          </h1>
          <p className="text-sm text-white/65 leading-relaxed">
            Built for our studio and storefront team to track daily deliverables,
            clear task ownership, and ten-day festival launch windows.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            <div className="flex items-start gap-3 rounded-[10px] bg-white/[0.04] border border-white/[0.1] p-4">
              <ShieldCheck
                className="w-4 h-4 text-white/80 mt-0.5 shrink-0"
                strokeWidth={1.5}
              />
              <div className="text-xs leading-relaxed text-white/70">
                <span className="font-medium text-white block">
                  Clear ownership
                </span>
                Everyone sees the shared schedule while edits stay tied to the
                assigned owner.
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-[10px] bg-white/[0.04] border border-white/[0.1] p-4">
              <CalendarRange
                className="w-4 h-4 text-white/80 mt-0.5 shrink-0"
                strokeWidth={1.5}
              />
              <div className="text-xs leading-relaxed text-white/70">
                <span className="font-medium text-white block">
                  Ten-day campaign timeline
                </span>
                Prep starts 10 days before every festival drop with scheduled prep
                tasks and morning reminders.
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/45">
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
              <span className="w-7 h-7 rounded-[6px] bg-[var(--sidebar)] border border-white/25 text-white flex items-center justify-center font-display font-medium text-sm">
                L
              </span>
              <span className="font-display text-base">Luxe Calendar</span>
            </div>
            <h2 className="font-display text-2xl font-medium">
              Sign in to workspace
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Use the email registered in your Luxe Premium team directory
            </p>
          </div>

          {error && (
            <div className="rounded-[6px] px-3.5 py-2.5 text-xs bg-[var(--danger-soft)] border border-[var(--danger)]/30 text-[var(--danger-text)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Work email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@luxepremium.in"
                  className="w-full min-h-[44px] rounded-[6px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] rounded-[6px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              width="100%"
              isLoading={loading}
              label={loading ? "Signing in" : "Sign in"}
            />
          </form>
        </div>
      </div>
    </div>
  );
}
