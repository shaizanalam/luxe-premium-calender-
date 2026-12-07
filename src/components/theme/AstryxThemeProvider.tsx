"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug } from "@/astryx-themes";

function subscribeToThemeAttr(callback: () => void) {
  if (typeof document === "undefined") return () => { };
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

function getThemeSnapshot(): "light" | "dark" {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.getAttribute("data-theme") === "light"
    ? "light"
    : "dark";
}

export function AstryxThemeProvider({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore<"light" | "dark">(
    subscribeToThemeAttr,
    getThemeSnapshot,
    (): "light" | "dark" => "dark"
  );

  return (
    <Theme theme={themes[defaultThemeSlug]} mode={mode}>
      {children}
    </Theme>
  );
}
