import type { Metadata } from "next";
import { PageHead } from "@/components/ui";
import { getRole } from "@/lib/auth";
import { MEETING_TYPES, WEEKEND } from "@/lib/constants";
import { addDays, isISODate, today, weekStart } from "@/lib/dates";
import { getSettings, meetingDayOffset } from "@/lib/data";
import { Editor } from "./Editor";

export const metadata: Metadata = { title: "Edit a week" };

export default async function SchedulePage({ searchParams }: {
  searchParams: Promise<{ date?: string; type?: string; mode?: string }>;
}) {
  const sp = await searchParams;
  const [role, settings] = await Promise.all([getRole(), getSettings()]);
  // a weekend-only user creates and edits weekend meetings only
  const types: readonly string[] = role === "weekend" ? [WEEKEND] : MEETING_TYPES;
  const type = types.includes(sp.type ?? "") ? sp.type! : types[0]!;
  // each meeting's usual day (Settings → Meeting days), counted from the Monday of its week
  const days = Object.fromEntries(types.map((t) => [t, meetingDayOffset(settings, t)]));
  // with no date given, this week's meeting (or next week's, once this week's has passed)
  let date = isISODate(sp.date) ? sp.date : addDays(weekStart(today()), days[type]);
  if (!isISODate(sp.date) && date < today()) date = addDays(date, 7);
  return (
    <>
      <PageHead title="Edit a week" sub="Pick the meeting and the week, then fill each part. Only eligible people are listed." />
      <Editor key={`${date}|${type}`} date={date} type={type} types={types} days={days} />
    </>
  );
}
