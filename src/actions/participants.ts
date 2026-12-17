"use server";
import { attemptFull, gaOn, logChange, needId, ok, Refusal, setSetting, strings } from "@/lib/action";
import { requireFull } from "@/lib/auth";
import { APPOINTED_ROLES, APPOINTMENTS, CATEGORIES, GROUPS, PRIVILEGES } from "@/lib/constants";
import { addDays, isISODate, today } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { gaSubstitutes, nfc } from "@/lib/text";

// The same writes as db.add_student, update_student, set_suspension, set_unavailable and delete_student.

export type PersonInput = {
  name: string; gender: string; privileges: string[]; groups: string[]; family: string | null; active?: boolean;
  appointment?: string;
};

async function clean(input: PersonInput) {
  const ga = await gaOn();
  const name = gaSubstitutes(nfc(input.name), ga);
  if (!name) throw new Refusal("Enter a name.");
  if (!(CATEGORIES as readonly string[]).includes(input.gender)) throw new Refusal("Choose a category.");
  const groups: string[] = GROUPS.filter((g) => strings(input.groups).includes(g));
  // only a brother can be appointed; a sister's appointment is dropped
  const appointed = input.gender === "Brother" ? APPOINTMENTS.find((a) => a === input.appointment) : undefined;
  // and only an appointed brother keeps a privilege kept for elders and servants
  const privileges = PRIVILEGES.filter((p) => strings(input.privileges).includes(p)
    && (appointed || !APPOINTED_ROLES.includes(p)));
  if (appointed) groups.push(appointed);
  const family = input.family ? gaSubstitutes(nfc(input.family), ga) || null : null;
  return { name, gender: input.gender, privileges: privileges.join(", "), groups: groups.join(", "), family };
}

export async function addPerson(input: PersonInput) {
  return attemptFull(async (user) => {
    const p = await clean(input);
    const same = await prisma.students.count({ where: { name: { equals: p.name, mode: "insensitive" } } });
    const made = await prisma.students.create({ data: { ...p, active: 1 }, select: { id: true } });
    await logChange(user, "Participant added", p.name);
    return ok(same ? `There was already someone called ${p.name}; added anyway.` : `Added ${p.name}.`);
  });
}

export async function updatePerson(id: number, input: PersonInput) {
  return attemptFull(async (user) => {
    needId(id);
    const p = await clean(input);
    await prisma.$transaction(async (tx) => {
      await tx.students.update({ where: { id }, data: { ...p, active: input.active ? 1 : 0 } });
      // keep the name snapshot on old schedules in step with the rename
      await tx.schedules.updateMany({ where: { student_id: id }, data: { assigned_person: p.name } });
      await tx.schedules.updateMany({ where: { assistant_id: id }, data: { assistant_name: p.name } });
      await logChange(user, "Participant edited", `${p.name} (active=${input.active ? "True" : "False"})`, tx);
    });
    return ok("Saved. Existing schedules show the updated name.");
  });
}

export async function setSuspension(id: number, suspended: boolean, until: string | null) {
  return attemptFull(async (user) => {
    needId(id);
    if (suspended && until && !isISODate(until)) throw new Refusal("Pick a valid end date.");
    await prisma.students.update({ where: { id }, data: { suspended: suspended ? 1 : 0, suspended_until: suspended ? until : null } });
    await logChange(user, `Suspension ${suspended ? "set" : "lifted"}`, `id ${id}${until && suspended ? ` until ${until}` : ""}`);
    return ok(suspended ? "Suspension saved." : "Suspension lifted.");
  });
}

/** The most parts a month Suggest should give this person; 0 or blank removes the limit. Kept as one JSON setting
 * (person id → number), so no new column is needed. */
export async function setMonthlyLimit(id: number, limit: number | null) {
  return attemptFull(async (user) => {
    needId(id);
    const n = limit === null ? 0 : Math.round(Number(limit));
    if (!Number.isFinite(n) || n < 0 || n > 20) throw new Refusal("Use a number from 1 to 20, or leave it empty for no limit.");
    const row = await prisma.settings.findUnique({ where: { key: "monthly_limits" } });
    let all: Record<string, number> = {};
    try { all = JSON.parse(row?.value || "{}") as Record<string, number>; } catch { all = {}; }
    if (n) all[String(id)] = n; else delete all[String(id)];
    await setSetting("monthly_limits", JSON.stringify(all));
    await logChange(user, "Monthly limit changed", `id ${id}: ${n || "none"}`);
    return ok(n ? `Suggest will give them at most ${n} part${n === 1 ? "" : "s"} a month.` : "Limit removed.");
  });
}

/** Mark two people as not to be put together on a part (apart = true), or undo it. Kept as one JSON setting, a list
 * of id pairs. Suggest keeps them apart unless nobody else is free, and the schedule warns if they are paired. */
export async function setNeverPair(id: number, other: number, apart: boolean) {
  return attemptFull(async (user) => {
    needId(id); needId(other);
    if (id === other) throw new Refusal("Pick someone else.");
    const row = await prisma.settings.findUnique({ where: { key: "never_pairs" } });
    let all: [number, number][] = [];
    try { all = JSON.parse(row?.value || "[]") as [number, number][]; } catch { all = []; }
    const same = (q: [number, number]) => (q[0] === id && q[1] === other) || (q[0] === other && q[1] === id);
    all = all.filter((q) => Array.isArray(q) && !same(q));
    if (apart) all.push([id, other]);
    await setSetting("never_pairs", JSON.stringify(all));
    await logChange(user, apart ? "Pair kept apart" : "Pair allowed again", `ids ${id} and ${other}`);
    return ok(apart ? "Suggest won't put them together." : "They can be paired again.");
  });
}

/** Meetings this person is already on from today (to the end date, if any): to reassign when suspending. */
export async function upcomingFor(id: number, until: string | null) {
  await requireFull();
  if (!Number.isSafeInteger(id) || (until !== null && !isISODate(until))) return [];
  try {
    const rows = await prisma.schedules.findMany({
      where: { OR: [{ student_id: id }, { assistant_id: id }], meeting_date: { gte: today(), ...(until ? { lte: until } : {}) } },
      orderBy: { meeting_date: "asc" }, select: { meeting_date: true, meeting_type: true, part_name: true },
    });
    return rows.map((r) => ({ date: r.meeting_date ?? "", type: r.meeting_type ?? "", part: r.part_name ?? "" }));
  } catch (e) {
    console.error(e); // only a hint on the page, so a failed read just shows none
    return [];
  }
}

export async function addAway(id: number, start: string, end: string) {
  return attemptFull(async (user) => {
    needId(id);
    if (!isISODate(start) || !isISODate(end || start)) throw new Refusal("Pick the first and last day.");
    const last = end && end >= start ? end : start;
    const days: string[] = [];
    for (let d = start; d <= last; d = addDays(d, 1)) days.push(d);
    if (days.length > 400) throw new Refusal("That period is over a year long.");
    await prisma.$transaction(async (tx) => {
      await tx.unavailable.createMany({ data: days.map((d) => ({ student_id: id, meeting_date: d })), skipDuplicates: true });
      const total = await tx.unavailable.count({ where: { student_id: id } });
      await logChange(user, "Away dates changed", `id ${id}: ${total} day(s)`, tx);
    });
    return ok("Away period added.");
  });
}

export async function clearAway(id: number) {
  return attemptFull(async (user) => {
    await prisma.unavailable.deleteMany({ where: { student_id: needId(id) } });
    await logChange(user, "Away dates changed", `id ${id}: 0 day(s)`);
    return ok("Away dates cleared.");
  });
}

export async function deletePerson(id: number) {
  return attemptFull(async (user) => {
    needId(id);
    const used = await prisma.schedules.count({ where: { OR: [{ student_id: id }, { assistant_id: id }] } });
    if (used) throw new Refusal("This person has saved assignments. Untick Active instead so the history stays intact.");
    const p = await prisma.students.delete({ where: { id } });
    await logChange(user, "Participant deleted", `id ${id}`);
    return ok(`${p.name} deleted.`);
  });
}
