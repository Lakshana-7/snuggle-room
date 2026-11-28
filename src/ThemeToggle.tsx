import { useTheme } from "./useTheme";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      aria-label="toggle dark theme"
      title={theme === "dark" ? "switch to pastel" : "switch to dark"}
      style={{
        border: "3px solid var(--ink)",
        background: "var(--panel)",
        color: "var(--ink)",
        borderRadius: 999,
        width: 44,
        height: 44,
        fontSize: 20,
        cursor: "pointer",
        boxShadow: "3px 3px 0 var(--shadow)",
      }}
    >
      {theme === "dark" ? "☀️" : "🌙"}
    </button>
  );
}
