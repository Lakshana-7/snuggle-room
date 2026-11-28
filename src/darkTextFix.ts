// Legacy inline dark-text hotfix retired; dark mode contrast is handled cleanly in src/theme.css.
const LEGACY_ID = "snuggle-dark-text-fix";
if (typeof document !== "undefined") {
  document.getElementById(LEGACY_ID)?.remove();
}
export {};
