"use client";
import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon } from "./icon";

export type WorkspaceLink = {
  label: string;
  href: string;
  icon: string;
};

function isTabActive(path: string, href: string) {
  if (href === "/" || href === "/parent" || href === "/partner" || href === "/admin") {
    return path === href;
  }
  return path === href || path.startsWith(href + "/");
}

export function WorkspaceNav({
  links,
  label,
}: {
  links: WorkspaceLink[];
  label: string;
}) {
  const path = usePathname();
  const [pending, setPending] = useState<{ target: string; fromPath: string } | null>(null);
  const pendingHref = pending && pending.fromPath === path && !isTabActive(path, pending.target) ? pending.target : null;
  const activeHref = pendingHref ?? links.find((l) => isTabActive(path, l.href))?.href ?? null;
  return (
    <nav aria-label={label}>
      {links.map(({ label: title, href, icon }) => (
        <Link
          href={href}
          key={href}
          prefetch={true}
          className={pendingHref === href ? "is-pending" : undefined}
          onPointerDown={() => setPending({ target: href, fromPath: path })}
          onClick={() => setPending({ target: href, fromPath: path })}
          aria-current={activeHref === href ? "page" : undefined}
        >
          <Icon name={icon} />
          {title}
        </Link>
      ))}
    </nav>
  );
}

export function MobileDock({ family, partner, admin, label, loading }: {
  family: WorkspaceLink[];
  partner: WorkspaceLink[];
  admin: WorkspaceLink[];
  label: string;
  loading: string;
}) {
  const path = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const items = path === "/partner/apply" && !partner.length ? family
    : /^\/partner(?:\/|$)/.test(path) ? partner
    : /^\/admin(?:\/|$)/.test(path) ? admin
    : path === "/" || /^\/(parent|activities|account)(?:\/|$)/.test(path) ? family : [];
  const section = path === "/" || path.startsWith("/activities/") ? "/parent/activities"
    : path.startsWith("/partner/bookings/") ? "/partner"
    : path === "/parent" || path === "/account/security" ? "/parent/profile" : path;
  const current = items.find(item => isTabActive(section, item.href))?.href ?? "";
  const [selected, select] = useOptimistic(current);
  if (!items.length) return null;
  return (
    <nav className="mobile-tabs" aria-label={label} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(item => (
        <Link key={item.href} href={item.href}
          aria-current={current === item.href ? "page" : undefined}
          data-selected={selected === item.href || undefined}
          onNavigate={event => {
            event.preventDefault();
            startTransition(() => {
              select(item.href);
              router.push(item.href);
            });
          }}>
          <span className="tab-symbol"><Icon name={item.icon} size={22} /></span>
          <span>{item.label}</span>
        </Link>
      ))}
      <span className="sr-only" role="status">{pending ? loading : ""}</span>
    </nav>
  );
}
