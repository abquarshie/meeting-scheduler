"use client";
import { useEffect, useMemo, useRef, useState } from "react";

/** Letters only, lower case, accents dropped, so "kwesi" finds "Kwɛsi" and "ama" finds "Ámá". */
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/ɛ/g, "e").replace(/ɔ/g, "o").replace(/ŋ/g, "n").toLowerCase();

/** A person list with a search box: looks like a dropdown; opened, a small search field narrows the names as you
 *  type. Enter takes the first (or highlighted) match, Escape closes, arrows move. */
export function PersonPicker({ value, ids, label, name, onChange, ariaLabel, none = "— Unassigned —", search = "Search…",
  empty = "No one matches" }: {
  value: number | null; ids: number[]; label: (id: number) => string; onChange: (id: number | null) => void;
  /** what the search looks in: the person's name, not the notes after it */
  name?: (id: number) => string;
  ariaLabel: string; none?: string; search?: string; empty?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // the matches: the "unassigned" row first (only when not searching), then every name holding what was typed
  const rows = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const hits = ids.filter((id) => { const t = fold((name ?? label)(id)); return words.every((w) => t.includes(w)); });
    return words.length ? hits : [null, ...hits];
  }, [q, ids, label, name]);

  useEffect(() => {
    if (!open) return;
    setAt(Math.max(0, rows.indexOf(value)));
    field.current?.focus();
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
    // only when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: "nearest" }); }, [at]);

  const choose = (id: number | null) => { onChange(id); setOpen(false); setQ(""); };
  return (
    // min-w-0 all the way down: a long line ("… · Public Talk next week · 1 of 4 in January") is cut off with "…"
    // instead of pushing the box wider than its column; the whole line shows on hover and in the open list
    <div className="relative min-w-0" ref={box}>
      <button type="button" className="input flex w-full min-w-0 items-center justify-between gap-2 text-left"
        aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel}
        title={value !== null ? label(value) : undefined} onClick={() => setOpen((o) => !o)}>
        <span className="min-w-0 flex-1 truncate">{value !== null ? label(value) : none}</span>
        <svg viewBox="0 0 20 20" className="size-4 flex-none text-faint" aria-hidden="true"><path d="M6 8l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open ? (
        <div className="absolute inset-x-0 top-full z-30 min-w-0 mt-1 overflow-hidden rounded-[10px] border border-line-strong bg-surface shadow-lg">
          <div className="border-b border-line p-1.5">
            <input ref={field} type="search" className="input min-h-8! py-1! text-sm" placeholder={search} value={q}
              aria-label={search}
              onChange={(e) => { setQ(e.target.value); setAt(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(i + 1, rows.length - 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
                else if (e.key === "Enter") { e.preventDefault(); if (rows.length) choose(rows[at] ?? null); }
                else if (e.key === "Escape") { e.preventDefault(); setOpen(false); setQ(""); }
              }} />
          </div>
          <ul ref={list} role="listbox" aria-label={ariaLabel} className="m-0 max-h-72 list-none overflow-y-auto p-1">
            {rows.map((id, i) => (
              <li key={id ?? "none"} role="option" aria-selected={id === value}
                className={`cursor-pointer rounded-[6px] px-2.5 py-1.5 text-sm break-words ${i === at ? "bg-brand-soft" : ""} ${id === value ? "font-semibold" : ""} ${id === null ? "text-muted" : ""}`}
                onMouseEnter={() => setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(id)}>
                {id === null ? none : label(id)}
              </li>
            ))}
            {!rows.length ? <li className="px-2.5 py-1.5 text-sm text-muted">{empty}</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
