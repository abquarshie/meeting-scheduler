"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/icons";
import { toCSV } from "@/lib/text";

function useParam() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (patch: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) if (v === null || v === "") q.delete(k); else q.set(k, v);
    router.replace(`${path}?${q.toString()}`, { scroll: false });
  };
}

const LABELS: Record<string, string> = { month: "One month", "3": "Last 3 months", "6": "Last 6 months", "12": "Last 12 months", custom: "Custom" };

export function Filters({ span, month, months, from, to, future, activeOnly }: {
  span: string; month: string; months: { value: string; label: string }[]; from: string; to: string; future: boolean; activeOnly: boolean;
}) {
  const set = useParam();
  return (
    <div className="card grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="field w-48"><span>Period</span>
          <select className="input" value={span} onChange={(e) => set({ span: e.target.value === "month" ? null : e.target.value, from: null, to: null })}>
            {Object.entries(LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        {span === "month" ? (
          <label className="field w-56"><span>Month</span>
            <select className="input" value={month} onChange={(e) => set({ m: e.target.value })}>
              {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </label>
        ) : null}
        {span === "custom" ? (
          <>
            <label className="field w-44"><span>From</span><input type="date" className="input" value={from} onChange={(e) => set({ from: e.target.value })} /></label>
            <label className="field w-44"><span>To</span><input type="date" className="input" value={to} onChange={(e) => set({ to: e.target.value })} /></label>
          </>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {span !== "month" ? (
          <label className="check"><input type="checkbox" checked={future} onChange={(e) => set({ future: e.target.checked ? "1" : null })} />
            Include parts already planned after today</label>
        ) : null}
        <label className="check"><input type="checkbox" checked={activeOnly} onChange={(e) => set({ all: e.target.checked ? null : "1" })} />
          Active participants only</label>
      </div>
    </div>
  );
}

export function CsvButton({ header, rows, name }: { header: string[]; rows: (string | number)[][]; name: string }) {
  return (
    <button type="button" className="btn w-fit" onClick={() => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([toCSV(header, rows)], { type: "text/csv;charset=utf-8" }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }}><Icon name="download" /> Download report (CSV)</button>
  );
}

export function PersonPick({ people, value }: { people: { id: number; name: string }[]; value: number }) {
  const set = useParam();
  return (
    <select className="input" aria-label="Participant" value={value} onChange={(e) => set({ person: e.target.value })}>
      {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}
