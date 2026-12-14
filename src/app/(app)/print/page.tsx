import type { Metadata } from "next";
import { Note, PageHead } from "@/components/ui";
import { getRole } from "@/lib/auth";
import { calPath } from "@/lib/calLink";
import { LANGUAGES, MIDWEEK, WEEKEND } from "@/lib/constants";
import { eventWeeks, getEvents, getMetas, getPeople, getRows, getSettings, key, meetingRows, savedMeetings, setting, templateNames } from "@/lib/data";
import { addDays, fmtDate, longDate, monthLabel, relativeWeek, today, weekLabel, weekStart } from "@/lib/dates";
import { reminderText, remindersFrom } from "@/lib/reminders";
import { talkText } from "@/lib/text";
import { Printing, type ReminderCard as Card } from "./Printing";

export const metadata: Metadata = { title: "Send & print" };

const partLabel = (r: { part_name: string | null; part_no: number | null; minutes: number | null; hall: string }) => {
  if (r.part_name === "Public Talk Speaker") return "Public Talk & Closing Prayer";
  let label = r.part_name ?? "";
  if (r.minutes && !label.toLowerCase().includes("min")) label += ` (${r.minutes} min)`;
  if (r.part_no) label = `${r.part_no}. ${label}`;
  if (r.hall !== "main_hall") label += r.hall === "aux_1" ? " · Auxiliary classroom 1" : " · Auxiliary classroom 2";
  return label;
};

export default async function PrintPage({ searchParams }: { searchParams: Promise<{ meeting?: string; month?: string; tab?: string }> }) {
  const [sp, allRows, metas, people, settings, templates, events, role] = await Promise.all([
    searchParams, getRows(), getMetas(), getPeople(), getSettings(), templateNames(), getEvents(), getRole(),
  ]);
  // a weekend-only user prints the weekend schedule sheet and nothing else
  const weekendOnly = role === "weekend";
  const rows = weekendOnly ? allRows.filter((r) => r.meeting_type === WEEKEND) : allRows;
  const meetings = savedMeetings(rows);
  const title = weekendOnly ? "Weekend send & print" : "Send & print";
  if (!meetings.length) {
    return <><PageHead title={title} /><Note>No {weekendOnly ? "weekend " : ""}schedules have been created yet.</Note></>;
  }
  const language = (LANGUAGES as readonly string[]).includes(setting(settings, "slip_language")) ? setting(settings, "slip_language") : "English";
  const months = [...new Set(meetings.map((m) => m.date.slice(0, 7)))].sort().reverse();
  const scope = sp.month ? "month" : "meeting";
  const now = today();
  const firstAhead = [...meetings].filter((m) => m.date >= now).sort((a, b) => a.date.localeCompare(b.date))[0] ?? meetings[0];
  const meeting = meetings.find((m) => key(m.date, m.type) === sp.meeting) ?? firstAhead;
  const month = scope === "month" && months.includes(sp.month!) ? sp.month! : meeting.date.slice(0, 7);
  const chosen = (scope === "month" ? meetings.filter((m) => m.date.startsWith(month)) : [meeting])
    .sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));

  const meta = metas.get(key(meeting.date, meeting.type));
  const summary = scope === "meeting" ? {
    heading: meta?.heading ?? "", talk: meeting.type === WEEKEND ? talkText(meta) || "— title not entered —" : "",
    rows: meetingRows(rows, meeting.date, meeting.type).sort((a, b) => a.sort_order - b.sort_order).map((r) => ({
      part: partLabel(r), person: r.person ?? "— unassigned —", assistant: r.needs_assistant === 1 ? r.assistant ?? "— needed —" : "",
    })),
  } : null;
  const chosenRows = chosen.flatMap((m) => meetingRows(rows, m.date, m.type));
  const slipCount = chosenRows.filter((r) => r.student_part === 1 && r.person).length;
  const slipAux = chosenRows.filter((r) => r.student_part === 1 && r.person && r.hall !== "main_hall").length;

  // weeks for the weekly card: every week with a meeting, and assembly/convention weeks
  const weeks = [...new Set([...meetings.map((m) => weekStart(m.date)), ...eventWeeks(events).keys()])].sort();
  const thisWeek = weekStart(now);
  const weekOptions = weeks.map((w) => {
    const rel = relativeWeek(w, thisWeek);
    return { value: w, label: weekLabel(w) + (["this week", "last week", "next week"].includes(rel) ? ` · ${rel}` : "") };
  });
  const allMonths = months.map((m) => ({ value: m, label: monthLabel(m) }));
  // who has something in each month, for the one-person card
  const perMonth = new Map<string, Map<number, number>>();
  for (const r of rows) {
    const m = r.meeting_date.slice(0, 7);
    let counts = perMonth.get(m);
    if (!counts) perMonth.set(m, counts = new Map());
    for (const id of [r.student_id, r.assistant_id]) if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const monthPeople: Record<string, { id: number; label: string }[]> = {};
  for (const m of months) {
    const counts = perMonth.get(m) ?? new Map<number, number>();
    monthPeople[m] = people.filter((p) => counts.has(p.id)).map((p) => ({ id: p.id, label: `${p.name} (${counts.get(p.id)})` }));
  }

  // reminders for everyone with a part in the chosen week (a meeting's whole week, midweek and weekend) or month
  const congregation = setting(settings, "congregation");
  const from = scope === "month" ? `${month}-01` : weekStart(meeting.date);
  const to = scope === "month" ? `${month}-31` : addDays(weekStart(meeting.date), 6);
  const cards: Card[] = remindersFrom(rows.filter((r) => r.meeting_date >= from && r.meeting_date <= to)).map((r) => {
    const text = reminderText(r, congregation);
    return {
      id: r.id, name: r.name, text, cal: weekendOnly ? "" : calPath(r.id), // calendar links are for full sign-ins only
      wa: `https://wa.me/?text=${encodeURIComponent(text)}`,
      lines: r.duties.map((d) => `${longDate(d.date)}: ${d.assisting ? `assisting ${d.with ?? ""} with ` : ""}${d.part}`),
    };
  });
  const remindFor = scope === "month" ? monthLabel(month) : weekLabel(weekStart(meeting.date));

  return (
    <>
      <PageHead title={title} sub="Pick a meeting or a month, then remind the people on it, print, or share." />
      <Printing
        weekendOnly={weekendOnly} scope={scope} language={language}
        meetings={meetings.map((m) => ({ value: key(m.date, m.type), label: `${fmtDate(m.date)} · ${m.type}` }))}
        meeting={key(meeting.date, meeting.type)} months={allMonths} month={month}
        chosen={chosen.map((m) => key(m.date, m.type))} chosenText={chosen.map((m) => `${fmtDate(m.date)} · ${m.type}`).join(", ")}
        summary={summary} editHref={`/schedule?${new URLSearchParams({ date: meeting.date, type: meeting.type })}`}
        slipCount={slipCount} slipAux={slipAux} hasS89={templates.has(`s89_${language}`)} hasS140={templates.has(`s140_${language}`)}
        weekendMonths={[...new Set(meetings.filter((m) => m.type === WEEKEND).map((m) => m.date.slice(0, 7)))].sort()}
        weekendMeetings={meetings.filter((m) => m.type === WEEKEND).map((m) => key(m.date, m.type))}
        midweekMonths={[...new Set(meetings.filter((m) => m.type === MIDWEEK).map((m) => m.date.slice(0, 7)))].sort().reverse()}
        weeks={weekOptions} defaultWeek={weeks.find((w) => w >= thisWeek) ?? weeks[weeks.length - 1]}
        monthPeople={monthPeople} cards={cards} remindFor={remindFor}
        tab={sp.tab === "print" || sp.tab === "share" ? sp.tab : "remind"}
        times={{ midweek: setting(settings, "midweek_time"), weekend: setting(settings, "weekend_time") || setting(settings, "meeting_time") }} />
    </>
  );
}
