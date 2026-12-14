import Link from "next/link";
import { Icon } from "@/components/icons";
import { getUser, roleOf } from "@/lib/auth";
import { BACKUP_REMINDER_DAYS, LANGUAGES, MIDWEEK, WEEKEND } from "@/lib/constants";
import {
  fillCounts, getEvents, getMetas, getPeople, getRows, getSettings, getWorkbook, key,
  meetingRows, savedMeetings, setting, templateNames, workbookStatus,
} from "@/lib/data";
import { addDays, daysAway, daysBetween, longDate, shortDay, today } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { remindersFrom } from "@/lib/reminders";
import { talkText } from "@/lib/text";

const editHref = (date: string, type: string) =>
  `/schedule?${new URLSearchParams({ date, type }).toString()}`;
const createHref = (date: string) => `/schedule?${new URLSearchParams({ date, type: MIDWEEK }).toString()}`;
const weekendHref = `/schedule?${new URLSearchParams({ type: WEEKEND }).toString()}`;

export default async function Home() {
  const now = today();
  // only this week onwards: everything below is about what is coming up
  const [user, people, rows, metas, settings, workbook, events, templates, anySaved] = await Promise.all([
    getUser(), getPeople(), getRows({ from: addDays(now, -7) }), getMetas(), getSettings(), getWorkbook(), getEvents(),
    templateNames(), prisma.schedules.findFirst({ select: { id: true } }),
  ]);

  // a weekend-only user sees his meetings only, and none of the setup or backup reminders (those are the admin's)
  const weekend = user !== null && roleOf(user) === "weekend";

  // what a new installation still needs before it can print
  const gaps: [string, string][] = [];
  if (!weekend) {
    if (!people.length) gaps.push(["participants", "/participants"]);
    if (!setting(settings, "congregation")) gaps.push(["congregation name", "/admin?tab=settings"]);
    if (!workbook.weeks.length) gaps.push(["workbook", "/workbook"]);
    if (!LANGUAGES.some((l) => templates.has(`s89_${l}`))) gaps.push(["blank S-89", "/admin?tab=data"]);
    if (!LANGUAGES.some((l) => templates.has(`s140_${l}`))) gaps.push(["S-140 template", "/admin?tab=data"]);
  }

  const upcoming = savedMeetings(rows).filter((m) => m.date >= now && (!weekend || m.type === WEEKEND)).sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type));
  const toCreate = weekend ? [] : workbookStatus(workbook.weeks, rows, settings, events)
    .filter((w) => w.status === "to create" && w.meeting >= now).sort((a, b) => a.meeting.localeCompare(b.meeting));
  const gap = toCreate[0];

  const lastExport = setting(settings, "last_export");
  const backupDays = lastExport ? daysBetween(lastExport, now) : null;

  const next = upcoming[0];
  // everything that wants a hand, newest worry first: setup gaps, a week not created, the backup
  const attention: { text: string; href: string; tone: "warn" | "bad" | "accent"; icon: "warning" | "calendar" | "shield" | "add" | "clock" }[] = [];
  if (next && gap) attention.push({ text: `${gap.label} (${longDate(gap.meeting)}) has no schedule yet`, href: createHref(gap.meeting), tone: "warn", icon: "calendar" });
  if (!weekend && anySaved && (backupDays === null || backupDays >= BACKUP_REMINDER_DAYS)) {
    attention.push({ text: backupDays === null ? "No backup downloaded yet. The database is the only copy of your schedules." : `Last backup was ${backupDays} days ago`, href: "/admin?tab=data", tone: "bad", icon: "shield" });
  }
  // the people with a part in the next seven days, for the WhatsApp reminders
  const remindRows = rows.filter((r) => r.meeting_date >= now && r.meeting_date <= addDays(now, 6) && (!weekend || r.meeting_type === WEEKEND));
  const toRemind = remindersFrom(remindRows).length;
  if (toRemind) attention.push({ text: `Remind the ${toRemind} ${toRemind === 1 ? "person" : "people"} with a part in the next 7 days`, href: "/print?tab=remind", tone: "accent", icon: "clock" });
  // the setup still to do, as one row rather than one per step
  if (gaps.length) {
    attention.push({ text: `${gaps.length} setup ${gaps.length === 1 ? "step" : "steps"} left: ${gaps.map(([w]) => w).join(", ")}`, href: gaps[0][1], tone: "accent", icon: "add" });
  }
  const iconTone = { warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", accent: "bg-brand-soft text-brand-ink" };

  return (
    <>
      <h1 className="sr-only">Home</h1>
      <div className="stack">
        {!people.length && weekend ? (
          <div className="hero">
            <div className="text-sm text-white/70">Getting started</div>
            <h2 className="mt-1 mb-2 text-2xl font-semibold tracking-tight">No participants yet</h2>
            <p className="mt-0 mb-0 max-w-lg text-sm text-white/75">Weekend schedules are filled from the participants list, which the app&apos;s admin keeps.</p>
          </div>
        ) : !people.length ? (
          <div className="hero">
            <div className="text-sm text-white/70">Getting started</div>
            <h2 className="mt-1 mb-2 text-2xl font-semibold tracking-tight">Add your participants first</h2>
            <p className="mt-0 mb-5 max-w-lg text-sm text-white/75">Schedules are filled from the people you add, with the parts each one can take.</p>
            <Link className="btn primary" href="/participants"><Icon name="add" /> Add participants</Link>
          </div>
        ) : next ? (() => {
          const mrows = meetingRows(rows, next.date, next.type);
          const meta = metas.get(key(next.date, next.type));
          const { filled, needed } = fillCounts(mrows);
          const open = needed - filled;
          const detail = next.type === MIDWEEK ? meta?.heading : talkText(meta);
          return (
            <div className="hero">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm text-white/75">Next meeting · {next.type} · {daysAway(next.date)}</div>
                  <h2 className="mt-1 mb-0 text-2xl font-semibold tracking-tight">{longDate(next.date)}</h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-white/75">
                    <span className={`pill ${open ? "bg-white/15! text-white!" : "bg-emerald-400/20! text-emerald-100!"}`}>
                      <Icon name={open ? "clock" : "check"} />{open ? `${open} ${open === 1 ? "slot" : "slots"} open` : "Every part filled"}
                    </span>
                    {detail ? <span className="truncate">{detail}</span> : null}
                  </div>
                </div>
                <div className="btns">
                  <Link className="btn primary" href={editHref(next.date, next.type)}><Icon name="edit" /> {open ? "Fill open slots" : "Edit schedule"}</Link>
                  <Link className="btn" href={`/print?meeting=${encodeURIComponent(key(next.date, next.type))}`}><Icon name="print" /> {weekend ? "Print sheet" : "Print slips"}</Link>
                </div>
              </div>
            </div>
          );
        })() : weekend ? (
          <div className="hero">
            <div className="text-sm text-white/70">No weekend meetings coming up</div>
            <h2 className="mt-1 mb-1 text-2xl font-semibold tracking-tight md:text-3xl">Create the next weekend schedule</h2>
            <p className="mt-0 mb-5 text-sm text-white/75">Pick the date, then the chairman, speaker, reader and prayers.</p>
            <div className="btns"><Link className="btn primary" href={weekendHref}><Icon name="add" /> Create a weekend schedule</Link></div>
          </div>
        ) : (
          <div className="hero">
            <div className="text-sm text-white/70">{gap ? "Next workbook week" : "No meetings yet"}</div>
            <h2 className="mt-1 mb-1 text-2xl font-semibold tracking-tight md:text-3xl">{gap ? longDate(gap.meeting) : "Create your first schedule"}</h2>
            <p className="mt-0 mb-5 text-sm text-white/75">{gap ? `${gap.label} has no schedule yet.` : "Upload the workbook to get each week's parts, then create the first schedule."}</p>
            <div className="btns">
              <Link className="btn primary" href={gap ? createHref(gap.meeting) : "/schedule"}><Icon name="add" /> {gap ? "Create this week" : "Create a schedule"}</Link>
              {gap ? null : <Link className="btn" href="/workbook"><Icon name="upload" /> Upload workbook</Link>}
            </div>
          </div>
        )}

        {attention.length || upcoming.length > 1 ? (
          <div className="card">
            <div className="card-head">
              <h2>Up next</h2>
              {weekend ? null : <Link className="text-[13px] font-medium no-underline" href="/month">Whole month</Link>}
            </div>
            <div className="rows">
              {attention.map((a) => (
                <Link key={a.text} href={a.href} className="row-link">
                  <span className={`row-icon ${iconTone[a.tone]}`}><Icon name={a.icon} /></span>
                  <span className="min-w-0 text-sm">{a.text}</span>
                  <span className="chev"><Icon name="chevron" /></span>
                </Link>
              ))}
              {upcoming.slice(1, 5).map((m) => {
                const meta = metas.get(key(m.date, m.type));
                const c = fillCounts(meetingRows(rows, m.date, m.type));
                const open = c.needed - c.filled;
                const [day, mon] = shortDay(m.date).split(" ").slice(1);
                const detail = (m.type === MIDWEEK ? meta?.heading : talkText(meta)) || "";
                return (
                  <Link key={key(m.date, m.type)} href={editHref(m.date, m.type)} className="row-link">
                    <span className="datebox"><span>{mon}</span><b>{day}</b></span>
                    <span className="grid min-w-0 flex-1">
                      <span className="text-sm font-semibold">{m.type === MIDWEEK ? "Midweek" : "Weekend"}</span>
                      <span className="truncate text-[13px] text-muted" title={detail || undefined}>{detail}</span>
                    </span>
                    <span className={`pill flex-none ${open ? "warn" : "ok"}`}>{open ? `${open} open` : "Filled"}</span>
                    <span className="chev"><Icon name="chevron" /></span>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
