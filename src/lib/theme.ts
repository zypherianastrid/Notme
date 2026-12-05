export type ThemeMode = "light" | "dark" | "system";
export type AccentTheme = "indigo" | "teal" | "rose" | "orange";

export function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "system") {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }
  return mode;
}

export function applyThemeTokens(mode: ThemeMode, accent: AccentTheme): void {
  const resolved = resolveTheme(mode);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-accent", accent);
}
