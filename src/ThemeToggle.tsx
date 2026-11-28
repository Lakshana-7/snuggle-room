import { PixelIcon } from "./components/PixelIcon";
import { useTheme } from "./useTheme";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="toggle dark theme"
      title={theme === "dark" ? "switch to pastel day theme" : "switch to cozy dark theme"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        border: "2px solid var(--ink-brown, #4d303a)",
        background: "var(--surface-cream, #fff9fb)",
        color: "var(--ink-brown, #4d303a)",
        borderRadius: 999,
        width: 42,
        height: 42,
        cursor: "pointer",
        boxShadow: "var(--shadow-pixel, 3px 3px 0 #4d303a)",
      }}
    >
      <PixelIcon name={theme === "dark" ? "sun" : "moon"} size={18} />
    </button>
  );
}
