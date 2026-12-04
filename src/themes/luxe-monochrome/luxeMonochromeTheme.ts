import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

export const luxeMonochromeTheme = defineTheme({
  name: "luxe-monochrome",
  extends: neutralTheme,
  typography: {
    body: {
      family: "var(--font-jakarta)",
      fallbacks: "ui-sans-serif, system-ui, sans-serif",
    },
    heading: {
      family: "var(--font-serif)",
      fallbacks: "Georgia, serif",
    },
  },
  tokens: {
    "--color-accent": ["#09090b", "#fafafa"],
    "--color-accent-muted": ["rgba(9, 9, 11, 0.08)", "rgba(250, 250, 250, 0.14)"],
    "--color-on-accent": ["#ffffff", "#09090a"],
    "--color-neutral": ["rgba(9, 9, 11, 0.07)", "rgba(255, 255, 255, 0.08)"],
    "--color-background-body": ["#f6f6f6", "#09090a"],
    "--color-background-surface": ["#ffffff", "#121214"],
    "--color-background-card": ["#ffffff", "#121214"],
    "--color-background-muted": ["#efefef", "#1c1c1f"],
    "--color-background-popover": ["#ffffff", "#18181b"],
    "--color-text-primary": ["#09090b", "#fafafa"],
    "--color-text-secondary": ["#52525b", "#a1a1aa"],
    "--color-text-accent": ["#09090b", "#fafafa"],
    "--color-icon-primary": ["#09090b", "#fafafa"],
    "--color-icon-secondary": ["#52525b", "#a1a1aa"],
    "--color-icon-accent": ["#09090b", "#fafafa"],
    "--color-border": ["rgba(9, 9, 11, 0.09)", "rgba(255, 255, 255, 0.09)"],
    "--color-border-emphasized": [
      "rgba(9, 9, 11, 0.22)",
      "rgba(255, 255, 255, 0.2)",
    ],
    "--color-border-control": [
      "rgba(9, 9, 11, 0.2)",
      "rgba(255, 255, 255, 0.18)",
    ],
    "--color-error": ["#dc2626", "#ef4444"],
    "--color-on-error": ["#ffffff", "#ffffff"],
    "--color-text-error": ["#dc2626", "#ef4444"],
    "--color-icon-error": ["#dc2626", "#ef4444"],
    "--radius-element": "6px",
    "--radius-container": "10px",
    "--size-element-sm": "30px",
    "--size-element-md": "34px",
    "--size-element-lg": "38px",
  },
  components: {
    button: {
      base: {
        fontWeight: "500",
        letterSpacing: "-0.005em",
      },
      "variant:secondary": {
        borderColor: "var(--border-hairline)",
      },
    },
    icon: {
      "size:sm": { width: "15px", height: "15px" },
      "size:md": { width: "17px", height: "17px" },
      "size:lg": { width: "20px", height: "20px" },
    },
  },
  adaptations: {
    rules: [
      {
        when: { pointer: "coarse" },
        value: {
          tokens: {
            "--size-element-sm": "38px",
            "--size-element-md": "44px",
            "--size-element-lg": "48px",
          },
        },
      },
      {
        when: { width: { below: "sm" } },
        value: {
          tokens: {
            "--size-element-sm": "38px",
            "--size-element-md": "44px",
            "--size-element-lg": "48px",
          },
          components: {
            icon: {
              "size:sm": { width: "16px", height: "16px" },
              "size:md": { width: "18px", height: "18px" },
            },
          },
        },
      },
    ],
  },
});
