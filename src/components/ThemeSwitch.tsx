"use client";
import { useEffect, useState } from "react";
import { Icon } from "./icons";

/** Light or dark, overriding the system setting. Kept on this device (localStorage); the script in the root layout
 * applies it before the first paint so the page never flashes the other way. */
export function ThemeSwitch() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const set = document.documentElement.dataset.theme;
    setDark(set ? set === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);
  const flip = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* private mode: this visit only */ }
  };
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button type="button" className="btn ghost small text-muted!" onClick={flip} title={label} aria-label={label}
      disabled={dark === null}>
      <Icon name={dark ? "sun" : "moon"} />
    </button>
  );
}
