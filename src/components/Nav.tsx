"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

/** One sidebar item. Its pages are shown as a segmented control in the toolbar when there is more than one. */
export type NavItem = { label: string; short?: string; icon: IconName; pages: { href: string; label: string }[] };

function on(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function currentItem(items: NavItem[], path: string) {
  return items.find((i) => i.pages.some((p) => on(path, p.href)));
}

export function SideNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const cur = currentItem(items, path);
  return (
    <nav aria-label="Main" className="grid gap-px">
      {items.map((i) => (
        <Link key={i.label} href={i.pages[0].href} aria-current={i === cur ? "page" : undefined} className="nav-link">
          <Icon name={i.icon} />{i.label}
        </Link>
      ))}
    </nav>
  );
}

/** The toolbar along the top of the window: the section's name, and its pages as a segmented control. */
export function Toolbar({ items, children }: { items: NavItem[]; children?: React.ReactNode }) {
  const path = usePathname();
  const cur = currentItem(items, path);
  const page = cur?.pages.find((p) => on(path, p.href));
  return (
    <header className="toolbar">
      <a href="/" className="toolbar-home md:hidden" aria-label="Home">
        <img src="/icon.svg" alt="" className="size-7 rounded-[7px]" />
      </a>
      <div className="toolbar-title">{cur ? cur.label : "Home"}</div>
      {cur && cur.pages.length > 1 ? (
        <nav className="segmented" aria-label={`${cur.label} pages`}>
          {cur.pages.map((p) => (
            <Link key={p.href} href={p.href} aria-current={p === page ? "page" : undefined}>{p.label}</Link>
          ))}
        </nav>
      ) : null}
      <div className="ml-auto flex items-center gap-1.5">{children}</div>
    </header>
  );
}

/** Phones: every section along the bottom, as on an iPhone. */
export function TabBar({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const cur = currentItem(items, path);
  return (
    <nav aria-label="Main" className="tabbar md:hidden">
      {items.map((i) => (
        <Link key={i.label} href={i.pages[0].href} aria-current={i === cur ? "page" : undefined}>
          <Icon name={i.icon} />{i.short ?? i.label}
        </Link>
      ))}
    </nav>
  );
}
