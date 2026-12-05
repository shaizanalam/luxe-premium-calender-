"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { AVATAR_CHOICES } from "@/lib/avatars";
import { formatPhoneNumber } from "@/lib/utils";
import { getMemberAvatarSrc } from "@/components/ui/MemberAvatar";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { BellRing, Check, LogOut, Moon, Sun } from "lucide-react";

export function ProfileWorkspace() {
  const router = useRouter();
  const {
    data,
    updateMyAvatar,
    pushPermission,
    pushSubscribed,
    enableWebPush,
  } = useWorkspace();

  const currentMember = data.currentMember;
  const currentResolvedSrc = getMemberAvatarSrc(
    currentMember?.name,
    currentMember?.avatar_url
  );
  const [selectedSrc, setSelectedSrc] = useState<string | null>(null);
  const effectiveSrc = selectedSrc ?? currentResolvedSrc ?? "/avatars/male.png";
  const hasChanged = Boolean(
    selectedSrc && selectedSrc !== currentResolvedSrc
  );

  const darkMode = useSyncExternalStore(
    (cb) => {
      window.addEventListener("luxe-theme-change", cb);
      return () => window.removeEventListener("luxe-theme-change", cb);
    },
    () => {
      const saved = localStorage.getItem("luxe-theme");
      return saved ? saved === "dark" : true;
    },
    () => true
  );

  const toggleTheme = () => {
    const next = !darkMode;
    localStorage.setItem("luxe-theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
    document.documentElement.setAttribute(
      "data-theme",
      next ? "dark" : "light"
    );
    window.dispatchEvent(new Event("luxe-theme-change"));
  };

  const handleSignOut = async () => {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  if (!currentMember) return null;

  const formattedPhone = formatPhoneNumber(currentMember.phone);

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="type-page-title text-[var(--text)]">
          Profile
        </h1>
        <p className="type-meta text-[var(--text-secondary)] mt-1">
          Choose your studio avatar and manage your device preferences
        </p>
      </div>

      {/* Current Profile Summary Card */}
      <section className="atelier-panel rounded-[16px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span className="w-20 h-20 rounded-full overflow-hidden bg-white border-2 border-[var(--accent)] shrink-0 inline-flex items-center justify-center shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={effectiveSrc}
              alt={currentMember.name}
              className="w-full h-full object-cover object-top scale-110"
            />
          </span>

          <div className="min-w-0 space-y-1">
            <h2 className="type-section-title text-[var(--text)] truncate">
              {currentMember.name}
            </h2>
            <p className="type-meta text-[var(--text-secondary)]">
              {currentMember.department} · {currentMember.role}
            </p>
            <p className="type-meta text-[var(--text-muted)] truncate">
              {currentMember.email}
              {formattedPhone ? ` · ${formattedPhone}` : ""}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          <Button
            variant="primary"
            size="md"
            label={hasChanged ? "Save avatar" : "Avatar saved"}
            isDisabled={!hasChanged}
            clickAction={async () => {
              if (!selectedSrc) return;
              const ok = await updateMyAvatar(selectedSrc);
              if (ok) setSelectedSrc(null);
            }}
            width="100%"
            className="sm:w-auto"
          />
        </div>
      </section>

      {/* Avatar Picker Grid */}
      <section className="atelier-panel rounded-[16px] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="type-section-title">Choose your avatar</h2>
            <p className="type-meta text-[var(--text-secondary)] mt-0.5">
              Tap an illustration below, then tap Save avatar
            </p>
          </div>
          <span className="type-meta tabular-nums text-[var(--text-muted)]">
            {AVATAR_CHOICES.length} styles
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Avatar choices"
          className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-3"
        >
          {AVATAR_CHOICES.map((choice) => {
            const active = effectiveSrc === choice.src;
            return (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={choice.label}
                onClick={() => setSelectedSrc(choice.src)}
                className={`relative rounded-[14px] p-2.5 flex flex-col items-center gap-2 transition-all active:scale-95 ${
                  active
                    ? "bg-[var(--surface-2)] ring-2 ring-[var(--accent)]"
                    : "bg-[var(--surface-2)]/45 hover:bg-[var(--surface-2)]"
                }`}
              >
                <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden bg-white border border-[var(--border-hairline)] inline-flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={choice.src}
                    alt={choice.label}
                    className="w-full h-full object-cover object-top scale-110"
                  />
                </span>
                <span className="type-micro font-medium text-[var(--text-secondary)] truncate max-w-full">
                  {choice.label}
                </span>

                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] flex items-center justify-center shadow"
                  >
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Preferences & Session */}
      <section className="atelier-panel rounded-[16px] p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-medium">Device &amp; account</h2>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="md"
            label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            icon={<Icon icon={darkMode ? Sun : Moon} />}
            onClick={toggleTheme}
          />

          {pushPermission !== "unsupported" && !pushSubscribed && (
            <Button
              variant="secondary"
              size="md"
              label="Enable push alerts"
              icon={<Icon icon={BellRing} />}
              clickAction={enableWebPush}
            />
          )}

          <Button
            variant="ghost"
            size="md"
            label="Sign out"
            icon={<Icon icon={LogOut} />}
            clickAction={handleSignOut}
          />
        </div>
      </section>
    </div>
  );
}
