export type Theme = "dark" | "light";

// Stories follow the toolbar's Theme (dark unless changed) on <html>, not the app's
// src/features/shell/theme/theme.ts. A story that clicks the ThemeToggle changes it until the
// next render, when preview.tsx sets it again.
let current: Theme = "dark";

export function applyTheme(theme: Theme = current) {
  current = theme;
  document.documentElement.dataset.theme = theme;
}
