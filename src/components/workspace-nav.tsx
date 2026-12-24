"use client";
import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Icon } from "./icon";
import {
  isWorkspaceTabActive,
  resolveActiveWorkspaceHref,
  type WorkspaceLink,
} from "@/lib/workspace-navigation";

export type { WorkspaceLink };

export function WorkspaceNav({
  links,
  label,
}: {
  links: WorkspaceLink[];
  label: string;
}) {
  const path = usePathname();
  const [pending, setPending] = useState<{ target: string; fromPath: string } | null>(null);

  const pendingHref =
    pending && pending.fromPath === path && !isWorkspaceTabActive(path, pending.target)
      ? pending.target
      : null;
  const activeHref = pendingHref ?? resolveActiveWorkspaceHref(path, links);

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

export function MobileDock({
  family,
  partner,
  admin,
  label,
  loading,
}: {
  family: WorkspaceLink[];
  partner: WorkspaceLink[];
  admin: WorkspaceLink[];
  label: string;
  loading: string;
}) {
  const path = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const nextParam = path.startsWith("/account/") ? searchParams.get("next") ?? "" : "";
  const items =
    path === "/partner/apply" && !partner.length
      ? family
      : /^\/partner(?:\/|$)/.test(path) || (nextParam.startsWith("/partner") && partner.length > 0)
        ? partner
        : /^\/admin(?:\/|$)/.test(path) || (nextParam.startsWith("/admin") && admin.length > 0)
          ? admin
          : path === "/" || /^\/(parent|activities|account)(?:\/|$)/.test(path)
            ? family
            : [];

  const section =
    path === "/" || path.startsWith("/activities/")
      ? "/parent/activities"
      : path.startsWith("/partner/bookings/")
        ? "/partner"
        : path === "/parent" || path === "/account/security"
          ? items === partner
            ? "/partner"
            : items === admin
              ? "/admin"
              : "/parent/profile"
          : path;

  const current = items.find((item) => isWorkspaceTabActive(section, item.href))?.href ?? "";
  const [selected, select] = useOptimistic(current);
  if (!items.length) return null;

  return (
    <nav
      className="mobile-tabs"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={current === item.href ? "page" : undefined}
          data-selected={selected === item.href || undefined}
          onNavigate={(event) => {
            event.preventDefault();
            startTransition(() => {
              select(item.href);
              router.push(item.href);
            });
          }}
        >
          <span className="tab-symbol">
            <Icon name={item.icon} size={22} />
          </span>
          <span>{item.label}</span>
        </Link>
      ))}
      <span className="sr-only" role="status">
        {pending ? loading : ""}
      </span>
    </nav>
  );
}
