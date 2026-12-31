import { canUseAdminPath, operatorHome } from "./permissions";
import type { Locale, ShellDictionary } from "./i18n";
import type { Identity } from "./types";

export type WorkspaceRole = "parent" | "partner" | "admin";

export type WorkspaceLink = {
  label: string;
  href: string;
  icon: string;
};

export function isWorkspaceTabActive(path: string, href: string): boolean {
  const cleanHref = href.split("?")[0] ?? href;
  if (cleanHref === "/" || cleanHref === "/parent" || cleanHref === "/partner" || cleanHref === "/admin") {
    return path === cleanHref;
  }
  if (cleanHref === "/partner" && path.startsWith("/partner/bookings/")) return true;
  return path === cleanHref || path.startsWith(`${cleanHref}/`);
}

export function resolveActiveWorkspaceHref(path: string, links: WorkspaceLink[]): string | null {
  if (path.startsWith("/partner/bookings/")) {
    const partnerHome = links.find((l) => l.href === "/partner");
    if (partnerHome) return partnerHome.href;
  }
  if (path.startsWith("/activities/")) {
    const explore = links.find((l) => l.href === "/parent/activities");
    if (explore) return explore.href;
  }
  return links.find((l) => isWorkspaceTabActive(path, l.href))?.href ?? null;
}

export function buildWorkspaceLinks(
  role: WorkspaceRole,
  actor: Identity | null | undefined,
  dictionary: ShellDictionary,
  locale: Locale,
): WorkspaceLink[] {
  const base: WorkspaceLink[] =
    role === "parent"
      ? [
          { label: dictionary.nav.overview, href: "/parent", icon: "home" },
          { label: dictionary.nav.exploreActivities, href: "/parent/activities", icon: "search" },
          {
            label: locale === "ar" ? "سلة الطلبات" : "Request basket",
            href: "/parent/basket",
            icon: "grid",
          },
          { label: dictionary.nav.myBookings, href: "/parent/bookings", icon: "calendar" },
          { label: dictionary.nav.childrenAccount, href: "/parent/profile", icon: "person" },
          { label: dictionary.nav.savedActivities, href: "/parent/saved", icon: "heart" },
          {
            label: locale === "ar" ? "دعم العائلات" : "Family support",
            href: "/parent/support",
            icon: "grid",
          },
          { label: dictionary.becomePartner, href: "/partner/apply", icon: "grid" },
        ]
      : role === "partner"
        ? [
            { label: dictionary.nav.requests, href: "/partner", icon: "calendar" },
            { label: dictionary.nav.listings, href: "/partner/programs", icon: "grid" },
            { label: dictionary.nav.organizations, href: "/partner/organizations", icon: "home" },
            { label: dictionary.nav.teamAccess, href: "/partner/team", icon: "person" },
            {
              label: locale === "ar" ? "دعم الشركاء" : "Partner support",
              href: "/partner/support",
              icon: "grid",
            },
          ]
        : [
            { label: dictionary.nav.overview, href: "/admin", icon: "home" },
            { label: dictionary.nav.providerReviews, href: "/admin/partners", icon: "person" },
            { label: dictionary.nav.catalogue, href: "/admin/programs", icon: "grid" },
            { label: dictionary.nav.allBookings, href: "/admin/bookings", icon: "calendar" },
            { label: dictionary.nav.correctionsAudit, href: "/admin/operations", icon: "check" },
            { label: dictionary.nav.supportRequests, href: "/admin/support", icon: "grid" },
            {
              label: locale === "ar" ? "رسائل التواصل" : "Contact messages",
              href: "/admin/contact-submissions",
              icon: "grid",
            },
            { label: dictionary.nav.websiteContent, href: "/admin/content", icon: "grid" },
          ].filter((link) => Boolean(actor && canUseAdminPath(actor, link.href)));

  const securityNext = role === "partner" ? "/partner" : role === "admin" && actor ? operatorHome(actor) : "/parent";
  return [
    ...base,
    {
      label: locale === "ar" ? "أمان الحساب" : "Account security",
      href: `/account/security?next=${encodeURIComponent(securityNext)}`,
      icon: "check",
    },
    {
      label: dictionary.notifications,
      href: `/${role}/notifications`,
      icon: "grid",
    },
  ];
}

export function buildWorkspaceSwitchers(
  currentRole: WorkspaceRole,
  actor: Identity | null | undefined,
  dictionary: ShellDictionary,
  locale: Locale,
  publicPage: boolean,
): WorkspaceLink[] {
  if (!actor) return [];
  const switchers: WorkspaceLink[] = [];
  if (publicPage || currentRole !== "parent") {
    switchers.push({
      label: locale === "ar" ? "الانتقال إلى حساب العائلة" : "Switch to Family",
      href: "/parent",
      icon: "home",
    });
  }
  if (actor.roles.includes("partner") && (publicPage || currentRole !== "partner")) {
    switchers.push({
      label: locale === "ar" ? "الانتقال إلى مساحة الشركاء" : "Switch to Partner Workspace",
      href: "/partner",
      icon: "grid",
    });
  }
  if (canUseAdminPath(actor, "/admin") && (publicPage || currentRole !== "admin")) {
    switchers.push({
      label: locale === "ar" ? "الانتقال إلى الإدارة" : "Switch to Admin",
      href: operatorHome(actor),
      icon: "check",
    });
  }
  return switchers;
}
