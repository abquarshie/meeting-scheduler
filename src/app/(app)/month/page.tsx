import type { Metadata } from "next";
import { requireFull } from "@/lib/auth";
import Link from "next/link";
import { MarkEventWeek } from "@/components/MarkEventWeek";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/Avatar";
import { Note, PageHead, Pill } from "@/components/ui";
import { EVENT_TEXT, MAIN_HALL, MIDWEEK, WEEKEND } from "@/lib/constants";
import {
  eventLabel, fillCounts, getEvents, getMeetingList, getMetas, getRows, getSettings, getWorkbook, key, meetingRows, savedMeetings,
  setting, workbookStatus,
} from "@/lib/data";
import { addDays, fmtDate, lastDayOfMonth, monthLabel, today, weekLabel, weekStart } from "@/lib/dates";
import { talkText } from "@/lib/text";
import { CreateWeeks } from "./CreateWeeks";
import { MonthPick } from "./MonthPick";

export const metadata: Metadata = { title: "Month" };

type Who = { part: string; name: string | null; assistant: string | null; needsAssistant: boolean };
type Line = { date: string; meeting: string; open: number | null; aux: boolean; heading: string; href?: string; parts: Who[] };

const hallTag = (hall: string) => (hall === MAIN_HALL ? "" : " · Aux");

export default async function MonthPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requireFull(); // not for a weekend-only user
  const [{ m }, saved, metas, settings, workbook, events] = await Promise.all([
    searchParams, getMeetingList(), getMetas(), getSettings(), getWorkbook(), getEvents(),
  ]);
  const thisMonth = today().slice(0, 7);
  const months = new Set([thisMonth, ...saved.map((x) => x.date.slice(0, 7)),
    ...workbook.weeks.filter((w) => w.start).map((w) => w.start!.slice(0, 7))]);
  const list = [...months].sort().reverse();
  const month = m && months.has(m) ? m : thisMonth;
  // the month plus a week either side, for workbook weeks that start in the month before
  const rows = await getRows({ from: addDays(`${month}-01`, -7), to: addDays(lastDayOfMonth(month), 7) });

  const lines: Line[] = [];
  for (const mt of savedMeetings(rows).filter((x) => x.date.startsWith(month))) {
    const r = meetingRows(rows, mt.date, mt.type);
    const meta = metas.get(key(mt.date, mt.type));
    const c = fillCounts(r);
    lines.push({
      date: mt.date, meeting: mt.type, open: c.needed - c.filled,
      aux: r.some((x) => x.hall !== MAIN_HALL), heading: meta?.heading || talkText(meta),
      href: `/schedule?${new URLSearchParams({ date: mt.date, type: mt.type })}`,
      parts: [...r].sort((a, b) => a.sort_order - b.sort_order).map((x) => ({
        part: (x.part_name || x.role || "").replace(/\s*\(\d+\s*min\.?\)/i, "") + hallTag(x.hall),
        name: x.person, assistant: x.assistant, needsAssistant: x.needs_assistant === 1,
      })),
    });
  }
  const toCreate: { date: string; label: string }[] = [];
  for (const w of workbookStatus(workbook.weeks, rows, settings, events)) {
    if (!w.meeting.startsWith(month) || w.status === "saved") continue;
    if (w.status === "no meeting") {
      lines.push({ date: w.meeting, meeting: MIDWEEK, open: null, aux: false, heading: `${w.label} · ${eventLabel(events, w.meeting)}`, parts: [] });
      continue;
    }
    toCreate.push({ date: w.meeting, label: w.label });
    lines.push({ date: w.meeting, meeting: MIDWEEK, open: null, aux: false, heading: `${w.label} · not created yet`,
      href: `/schedule?${new URLSearchParams({ date: w.meeting, type: MIDWEEK })}`, parts: [] });
  }
  // assemblies and conventions that line up with no workbook week
  const shown = new Set(lines.map((l) => l.date));
  for (const e of events) {
    if (e.start > lastDayOfMonth(month) || e.end < `${month}-01` || shown.has(e.start)) continue;
    lines.push({ date: e.start, meeting: "—", open: null, aux: false,
      heading: EVENT_TEXT[e.kind].en + (e.start === e.end ? "" : ` – ${fmtDate(e.end)}`), parts: [] });
  }
  lines.sort((a, b) => a.date.localeCompare(b.date) || a.meeting.localeCompare(b.meeting));
  const totalOpen = lines.reduce((n, l) => n + (l.open ?? 0), 0);
  const weeks = new Map<string, Line[]>();
  for (const l of lines) {
    const w = weekStart(l.date);
    weeks.set(w, [...(weeks.get(w) ?? []), l]);
  }

  return (
    <>
      <PageHead title="Month" sub="Every meeting this month, what is still open, and month-wide printing.">
        <div className="btns">
          <MonthPick months={list.map((x) => ({ value: x, label: monthLabel(x) }))} value={month} />
          <Link className="btn" href={`/print?month=${month}`}><Icon name="print" /> Print month</Link>
        </div>
      </PageHead>
      <div className="stack">
        <div className="flex flex-wrap gap-2">
          <Pill>{lines.filter((l) => l.open !== null).length} meetings</Pill>
          <Pill tone={totalOpen ? "warn" : "ok"}>{totalOpen ? `${totalOpen} open slots` : "Every slot filled"}</Pill>
          {toCreate.length ? <Pill tone="warn">{toCreate.length} workbook {toCreate.length === 1 ? "week" : "weeks"} not created</Pill> : null}
        </div>
        {lines.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {[...weeks].map(([w, ls]) => (
              <section key={w} className="card week-card" aria-label={weekLabel(w)}>
                <h2 className="section-title mb-0">{weekLabel(w)}</h2>
                {ls.map((l, i) => (
                  <div key={i} className="week-meeting">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">
                        {l.href ? <Link href={l.href}>{fmtDate(l.date)}</Link> : fmtDate(l.date)}
                        {l.meeting === MIDWEEK || l.meeting === WEEKEND ? <span className="font-normal text-muted"> · {l.meeting === MIDWEEK ? "Midweek" : "Weekend"}</span> : null}
                      </span>
                      {l.open === null ? null : <Pill tone={l.open ? "warn" : "ok"}>{l.open ? `${l.open} open` : "Filled"}</Pill>}
                      {l.aux ? <Pill>Aux classroom</Pill> : null}
                    </div>
                    {l.heading ? <div className="text-sm text-muted">{l.heading}</div> : null}
                    {l.parts.length ? (
                      <ul className="who-list">
                        {l.parts.map((x, k) => (
                          <li key={k}>
                            <span className="part">{x.part}</span>
                            <span className="who">
                              {x.needsAssistant ? (x.assistant ? <Avatar name={x.assistant} /> : <span className="avatar empty" title="No assistant yet" />) : null}
                              {x.name ? <><Avatar name={x.name} /><span>{x.name}</span></>
                                : <><span className="avatar empty" /><span className="font-normal text-faint">Open</span></>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : <Note>Nothing scheduled this month yet.</Note>}

        {toCreate.length ? (
          <div className="card grid gap-3">
            <h2 className="section-title mb-0">Workbook weeks without a schedule</h2>
            <CreateWeeks weeks={toCreate} auxDefault={setting(settings, "use_aux", "1") === "1"} />
            <details className="rounded-xl border border-line px-3 py-2">
              <summary className="cursor-pointer text-sm font-semibold">Is one of these an assembly or convention week?</summary>
              <div className="mt-3"><MarkEventWeek defaultDay={toCreate[0].date} /></div>
            </details>
          </div>
        ) : null}

      </div>
    </>
  );
}
