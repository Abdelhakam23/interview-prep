const root = document.documentElement;
const key = "ip.theme";

export function getTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved === "light" || saved === "dark") return saved;
  } catch {}
  return matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function setTheme(theme) {
  root.dataset.theme = theme;
  try { localStorage.setItem(key, JSON.stringify(theme)); } catch {}
}
