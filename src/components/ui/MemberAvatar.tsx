"use client";

const FEMALE_FIRST_NAMES = new Set([
  "nisha",
  "meera",
  "ananya",
  "diya",
  "priya",
  "aisha",
  "riya",
  "sara",
  "kavya",
  "neha",
  "pooja",
  "shreya",
  "aditi",
  "isha",
  "tara",
  "sneha",
  "maya",
  "elena",
  "sofia",
  "hana",
  "amara",
  "clara",
  "greta",
  "ines",
]);

export function getMemberAvatarSrc(
  name?: string | null,
  avatarUrl?: string | null
): string | null {
  if (avatarUrl) return avatarUrl;
  if (!name) return null;
  const firstName = name.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  if (!firstName) return null;
  return FEMALE_FIRST_NAMES.has(firstName)
    ? "/avatars/female.png"
    : "/avatars/male.png";
}

export function MemberAvatar({
  name,
  avatarUrl,
  size = "md",
  highlight = false,
  className = "",
}: {
  name?: string | null;
  avatarUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  highlight?: boolean;
  className?: string;
}) {
  const src = getMemberAvatarSrc(name, avatarUrl);

  const sizeClasses =
    size === "xs"
      ? "w-5 h-5 text-[9px]"
      : size === "sm"
      ? "w-8 h-8 text-[11px]"
      : size === "lg"
      ? "w-11 h-11 text-sm"
      : "w-9 h-9 text-xs";

  if (!src) {
    return (
      <span
        aria-hidden="true"
        className={`${sizeClasses} rounded-full bg-[var(--surface-2)] border border-[var(--border-strong)] text-[var(--text-primary)] font-semibold flex items-center justify-center shrink-0 ${className}`}
      >
        ?
      </span>
    );
  }

  return (
    <span
      className={`${sizeClasses} rounded-full overflow-hidden bg-white shrink-0 inline-flex items-center justify-center ${
        highlight
          ? "ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg)]"
          : "border border-[var(--border-strong)]"
      } ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={name ?? "Team member"}
        className="w-full h-full object-cover object-top scale-110"
      />
    </span>
  );
}
