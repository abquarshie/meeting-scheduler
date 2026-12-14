import type { Metadata } from "next";
import { requireFull } from "@/lib/auth";
import { Note, PageHead } from "@/components/ui";
import { HALL_NAMES, MAIN_HALL, ROLES } from "@/lib/constants";
import { KINDS, getPeople, getRows, kindOf, suspensionText } from "@/lib/data";
import { addDays, addMonths, fmtDate, isISODate, lastDayOfMonth, monthLabel, today } from "@/lib/dates";
import { CsvButton, Filters, PersonPick } from "./Controls";

export const metadata: Metadata = { title: "Summary" };

const SPANS = ["month", "3", "6", "12", "custom"] as const;

type SP = { span?: string; m?: string; from?: string; to?: string; future?: string; all?: string; person?: string };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireFull(); // not for a weekend-only user
  const [sp, people] = await Promise.all([searchParams, getPeople()]);
  const head = <PageHead title="Summary" sub="How many parts each person has, by elders, ministerial servants, brothers and sisters." />;
  if (!people.length) return <>{head}<Note>No participants yet.</Note></>;

  const now = today();
  const thisMonth = now.slice(0, 7);
  // the month list: a year back and three months ahead
  const months: string[] = [];
  for (let i = -12; i <= 3; i++) months.push(addMonths(thisMonth, i));
  const span = (SPANS as readonly string[]).includes(sp.span ?? "") ? sp.span! : "month";
  const month = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : thisMonth;
  if (!months.includes(month)) months.push(month);
  let start: string, end: string;
  if (span === "month") {
    start = `${month}-01`;
    end = lastDayOfMonth(month);
  } else if (span === "custom") {
    start = isISODate(sp.from) ? sp.from : addDays(now, -182);
    end = isISODate(sp.to) ? sp.to : now;
  } else {
    start = addDays(now, -Math.round(Number(span) * 30.4));
    end = now;
  }
  const future = span !== "month" && sp.future === "1";
  if (future) end = "9999-12-31";
  const activeOnly = sp.all !== "1";

  const personId = Number(sp.person) || people[0].id;
  const [period, personRows] = await Promise.all([getRows({ from: start, to: end }), getRows({ person: personId })]);
  const chosen = people.filter((p) => !activeOnly || p.active);
  const report = chosen.map((p) => {
    const own = period.filter((r) => r.student_id === p.id);
    const assisting = period.filter((r) => r.assistant_id === p.id);
    const dates = [...own, ...assisting].map((r) => r.meeting_date).sort();
    const roles: Record<string, number> = {};
    for (const r of own) if (r.role) roles[r.role] = (roles[r.role] ?? 0) + 1;
    return {
      name: p.name, kind: kindOf(p), group: p.groups.join(", ") || "Adult",
      status: !p.active ? "Inactive" : suspensionText(p, now) || "Active",
      parts: own.length, assisting: assisting.length, total: own.length + assisting.length,
      last: dates.length ? fmtDate(dates[dates.length - 1]) : "", roles,
    };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const groups = KINDS.map((k) => {
    const rows = report.filter((r) => r.kind === k);
    return { kind: k, rows, total: rows.reduce((n, r) => n + r.total, 0), none: rows.filter((r) => r.total === 0).length };
  }).filter((g) => g.rows.length);
  const roleCols = ROLES.filter((r) => report.some((x) => x.roles[r]));
  const none = report.filter((r) => r.total === 0);

  const header = ["Name", "Group", "Category", "Status", "Parts", "Assisting", "Total", "Last", ...roleCols];
  const csvRows = report.map((r) => [r.name, r.kind, r.group, r.status, r.parts, r.assisting, r.total, r.last, ...roleCols.map((c) => r.roles[c] ?? 0)]);
  const periodText = span === "month" ? monthLabel(month) : `${fmtDate(start)}${future ? " onwards" : ` to ${fmtDate(end)}`}`;

  const history = personRows // newest first already
    .slice(0, 100)
    .map((r) => ({
      date: r.meeting_date,
      part: r.assistant_id === personId && r.student_id !== personId ? `${r.part_name} (assistant)` : r.part_name ?? "",
      room: HALL_NAMES[r.hall || MAIN_HALL] ?? "",
    }));

  return (
    <>
      {head}
      <div className="stack">
        <Filters span={span} month={month} months={months.sort().reverse().map((m) => ({ value: m, label: monthLabel(m) }))}
          from={start} to={span === "custom" ? end : now} future={future} activeOnly={activeOnly} />
        {!report.length ? <Note>Nobody matches these filters.</Note> : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {groups.map((g) => (
                <a key={g.kind} href={`#${g.kind.replace(/\s/g, "-").toLowerCase()}`} className="card grid gap-0.5 no-underline">
                  <span className="text-sm text-muted">{g.kind}</span>
                  <span className="num text-2xl font-semibold text-ink">{g.total}</span>
                  <span className="text-xs text-muted">{g.total === 1 ? "part" : "parts"} · {g.rows.length} {g.rows.length === 1 ? "person" : "people"}{g.none ? `, ${g.none} with none` : ""}</span>
                </a>
              ))}
            </div>
            <div className="card grid gap-3">
              <div className="caption mt-0">{periodText}. Parts given and parts assisted on, most first.</div>
              {none.length ? <Note tone="warn">{none.length} {none.length === 1 ? "person has" : "people have"} no part in this period: {none.map((r) => r.name).join(", ")}</Note> : null}
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Name</th><th className="r">Parts</th><th className="r">Assisting</th><th className="r">Total</th><th>Last</th></tr></thead>
                  {groups.map((g) => (
                    <tbody key={g.kind} id={g.kind.replace(/\s/g, "-").toLowerCase()}>
                      <tr className="group-row"><th colSpan={3}>{g.kind}</th><th className="r num">{g.total}</th><th /></tr>
                      {g.rows.map((r) => (
                        <tr key={r.name}>
                          <td className="whitespace-nowrap font-medium">{r.name}{r.status !== "Active" ? <span className="ml-2 text-xs text-muted">{r.status}</span> : null}</td>
                          <td className="r num">{r.parts}</td><td className="r num">{r.assisting}</td>
                          <td className="r num font-semibold">{r.total}</td><td className="whitespace-nowrap">{r.last}</td>
                        </tr>
                      ))}
                    </tbody>
                  ))}
                </table>
              </div>
              <CsvButton header={header} rows={csvRows} name={`assignment_report_${start}_${future ? "9999-12-31" : end}.csv`} />
            </div>
          </>
        )}
        <div className="card grid gap-3">
          <h2 className="section-title mb-0" id="history">One person's parts</h2>
          <PersonPick people={people.map((p) => ({ id: p.id, name: p.name }))} value={personId} />
          {!history.length ? <div className="empty">No assignments yet.</div> : (
            <div className="table-wrap max-h-[60vh] overflow-y-auto">
              <table className="table">
                <thead><tr><th>Date</th><th>Part</th><th>Room</th></tr></thead>
                <tbody>{history.map((h, i) => <tr key={i}><td className="whitespace-nowrap">{fmtDate(h.date)}</td><td>{h.part}</td><td>{h.room}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
