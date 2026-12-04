import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  const indian12 = digits.match(/^91(\d{5})(\d{5})$/);
  if (indian12) {
    return `+91 ${indian12[1]} ${indian12[2]}`;
  }
  const indian10 = digits.match(/^(\d{5})(\d{5})$/);
  if (indian10) {
    return `+91 ${indian10[1]} ${indian10[2]}`;
  }
  return phone.trim();
}

export function buildWhatsAppShareUrl(
  phone: string | null | undefined,
  message: string
): string {
  const digits = (phone || "").replace(/\D/g, "");
  const encoded = encodeURIComponent(message);
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
