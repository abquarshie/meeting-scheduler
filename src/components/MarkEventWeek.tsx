"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CO_VISIT, EVENT_KINDS, EVENT_NAMES, EVENT_TEXT, MEMORIAL_TALK } from "@/lib/constants";
import { today } from "@/lib/dates";
import { py, pyGet } from "./py";
import { useAct } from "./useAct";

type Preview = { label: string; saved: { date: string; type: string; text: string }[] };

/** Mark a week as a circuit assembly or convention week (any day in the week will do), the Memorial's date,
 * or the circuit overseer's visit (his name and talk titles; the meetings go on).
 * Meetings that would go are listed, and cleared only once that is ticked (each can be brought back with Undo). */
export function MarkEventWeek({ defaultDay }: { defaultDay?: string }) {
  const router = useRouter();
  const [busy, act] = useAct();
  const [day, setDay] = useState(defaultDay ?? today());
  const [kind, setKind] = useState<string>("assembly");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [sure, setSure] = useState(false);
  const [co, setCo] = useState({ name: "", first: "", public: "", final: "" });

  useEffect(() => {
    let live = true;
    setSure(false);
    void pyGet<Preview>("week_preview", { day }).then((r) => { if (live && r.ok) setPreview(r); });
    return () => { live = false; };
  }, [day]);

  const memorial = kind === "memorial";
  const visit = kind === CO_VISIT;
  const weekendMemorial = memorial && [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
  // a weekday Memorial clears only that week's midweek meeting; a weekend one clears nothing
  // the circuit overseer's visit clears nothing: the meetings go on
  const saved = visit ? [] : (preview?.saved ?? []).filter((m) => !memorial || (!weekendMemorial && m.type === "Midweek Meeting"));
  return (
    <div className="grid gap-3">
      <div className="row2">
        <label className="field"><span>{memorial ? "Date of the Memorial" : "Any day in the week"}</span>
          <input className="input" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </label>
        <div className="field"><span>Kind of week</span>
          <div className="seg w-fit" role="group">
            {EVENT_KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{EVENT_NAMES[k]}</button>)}
            <button type="button" aria-pressed={visit} onClick={() => setKind(CO_VISIT)}>Circuit overseer</button>
          </div>
        </div>
      </div>
      {visit ? (
        <>
          <div className="text-sm">The meetings go on, changed: no auxiliary classroom; his first talk replaces the Congregation Bible Study;
            on the weekend he gives the public talk, and his final talk replaces the Watchtower reader (the study goes on, shorter).
            You can change these later in Edit a week.</div>
          <div className="row2">
            <label className="field"><span>His name</span>
              <input className="input" placeholder="e.g. Bro. Mensah" value={co.name} onChange={(e) => setCo({ ...co, name: e.target.value })} /></label>
            <label className="field"><span>Midweek talk (replaces the Bible study)</span>
              <input className="input" value={co.first} onChange={(e) => setCo({ ...co, first: e.target.value })} /></label>
            <label className="field"><span>Public talk</span>
              <input className="input" value={co.public} onChange={(e) => setCo({ ...co, public: e.target.value })} /></label>
            <label className="field"><span>Final talk (replaces the Watchtower reader)</span>
              <input className="input" value={co.final} onChange={(e) => setCo({ ...co, final: e.target.value })} /></label>
          </div>
          {preview?.saved.length ? <div className="caption mt-0">Already saved that week: {preview.saved.map((m) => m.text).join(", ")}. Open {preview.saved.length === 1 ? "it" : "each"} in Edit a week and save again to put his talks in.</div> : null}
        </>
      ) : null}
      {preview && !memorial && !visit ? <div className="text-sm"><b>{preview.label}</b> will show <b>{EVENT_TEXT[kind].en}</b> (in Ga: {EVENT_TEXT[kind].ga})</div> : null}
      {preview && memorial ? (
        <div className="text-sm">{weekendMemorial
          ? <>On a weekend: that weekend&apos;s public talk becomes <b>{MEMORIAL_TALK.en}</b> (in Ga: {MEMORIAL_TALK.ga}). The Watchtower Study goes on, and the midweek meeting is as usual.</>
          : <>On a weekday: <b>{preview.label}</b> has no midweek meeting; it shows <b>{EVENT_TEXT.memorial.en}</b> (in Ga: {EVENT_TEXT.memorial.ga}). The weekend meeting is as usual.</>}
        </div>
      ) : null}
      {saved.length ? (
        <>
          <div className="note warn">Already saved that week: {saved.map((m) => m.text).join(", ")}. Marking {memorial ? "the Memorial" : "the week"} clears {saved.length === 1 ? "it" : "them"}.</div>
          <label className="check"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
            Clear them (to bring one back later, remove the mark, then use Undo on Edit a week)</label>
        </>
      ) : null}
      <button type="button" className="btn primary w-fit" disabled={busy || (saved.length > 0 && !sure) || (visit && !co.name.trim())}
        onClick={() => act(() => py("mark_event", { day, kind, co }), () => { router.refresh(); if (visit) setCo({ name: "", first: "", public: "", final: "" }); })}>
        {memorial ? "Mark the Memorial" : visit ? "Mark the circuit overseer's visit" : `Mark as ${EVENT_NAMES[kind]} week`}
      </button>
    </div>
  );
}
