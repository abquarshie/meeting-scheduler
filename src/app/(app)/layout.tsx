import { signOutAction } from "@/actions/session";
import { Icon } from "@/components/icons";
import { LanguagePick } from "@/components/LanguagePick";
import { SideNav, TabBar, Toolbar, type NavItem } from "@/components/Nav";
import { requireUser, roleOf } from "@/lib/auth";
import { LANGUAGES } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { WhatsNew } from "@/components/WhatsNew";

export const dynamic = "force-dynamic"; // always the latest schedules

const ITEMS: NavItem[] = [
  { label: "Schedule", icon: "calendar", pages: [
    { href: "/month", label: "Month" }, { href: "/schedule", label: "Edit a week" }, { href: "/workbook", label: "Workbook" }] },
  { label: "People", icon: "people", pages: [{ href: "/participants", label: "People" }, { href: "/reports", label: "Summary" }] },
  { label: "Print", icon: "print", pages: [{ href: "/print", label: "Print" }] },
  { label: "Send", icon: "send", pages: [{ href: "/send", label: "Send" }] },
  { label: "Public talks", short: "Talks", icon: "mic", pages: [{ href: "/talks", label: "Public talks" }] },
  { label: "Settings", icon: "settings", pages: [{ href: "/admin", label: "Settings" }] },
];

// a weekend-only user sees just his part of the app (the other pages send him Home too)
const WEEKEND_ITEMS: NavItem[] = [
  { label: "Schedule", icon: "calendar", pages: [{ href: "/schedule", label: "Edit a week" }] },
  { label: "Print", icon: "print", pages: [{ href: "/print", label: "Print" }] },
  { label: "Send", icon: "send", pages: [{ href: "/send", label: "Send" }] },
  { label: "Public talks", short: "Talks", icon: "mic", pages: [{ href: "/talks", label: "Public talks" }] },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // the frame must render even when the database is down, so the page's own error screen shows inside it
  const [user, lang] = await Promise.all([
    requireUser(),
    prisma.settings.findUnique({ where: { key: "slip_language" } }).catch((e) => { console.error(e); return null; }),
  ]);
  const language = (LANGUAGES as readonly string[]).includes(lang?.value ?? "") ? lang!.value! : LANGUAGES[0];
  const weekend = roleOf(user) === "weekend";
  const items = weekend ? WEEKEND_ITEMS : ITEMS;
  const initials = user.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return (
    <div className="frame">
      <aside className="sidebar">
        <a className="sidebar-home" href="/">
          <img src="/icon.svg" alt="" className="size-8 rounded-[8px] shadow-soft" />
          <span className="leading-tight">Meeting Scheduler<span className="block text-xs font-normal text-muted">Home</span></span>
        </a>
        <SideNav items={items} />
        <div className="mt-auto grid gap-3 pt-4">
          {weekend ? null : <LanguagePick value={language} />}
          <div className="flex items-center gap-2.5 px-1">
            <span className="avatar">{initials}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user}</span>
              <span className="block text-xs text-muted">{weekend ? "Weekend meeting" : "Signed in"}</span>
            </span>
            <form action={signOutAction}>
              <button className="btn ghost small text-muted!" type="submit" title="Sign out" aria-label="Sign out"><Icon name="logout" /></button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <Toolbar items={items}>
          <ThemeSwitch />
          <span className="avatar size-7! text-[11px] md:hidden">{initials}</span>
          <form action={signOutAction} className="md:hidden">
            <button className="btn ghost small text-muted!" type="submit" aria-label="Sign out"><Icon name="logout" /></button>
          </form>
        </Toolbar>
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 md:px-8 md:pt-7 md:pb-16">{children}</main>
      </div>
      <TabBar items={items} />
      <WhatsNew />
    </div>
  );
}
