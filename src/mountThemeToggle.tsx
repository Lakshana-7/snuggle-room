import { createRoot } from "react-dom/client";
import { ThemeToggle } from "./ThemeToggle";

export function mountThemeToggle() {
  const el = document.createElement("div");
  Object.assign(el.style, { position: "fixed", bottom: "16px", right: "16px", zIndex: "9999" });
  document.body.appendChild(el);
  createRoot(el).render(<ThemeToggle />);
}