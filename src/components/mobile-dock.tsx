import { identity } from "@/lib/server-api";
import { serverDictionary } from "@/lib/server-locale";
import { canUseAdminPath } from "@/lib/permissions";
import { MobileDock } from "./workspace-nav";

export async function MobileNavigation() {
  const [{ dictionary: d, locale }, session] = await Promise.all([
    serverDictionary(), identity().catch(() => null),
  ]);
  const actor = session?.actor;
  const family = [
    { href: "/parent/activities", icon: "search", label: d.explore },
    { href: "/parent/saved", icon: "heart", label: d.nav.saved },
    { href: "/parent/bookings", icon: "calendar", label: d.nav.bookings },
    { href: "/parent/profile", icon: "person", label: d.nav.profile },
  ];
  const partner = actor?.roles.includes("partner") ? [
    { href: "/partner", icon: "calendar", label: d.nav.requests },
    { href: "/partner/programs", icon: "grid", label: d.nav.listings },
    { href: "/partner/organizations", icon: "home", label: locale === "ar" ? "المؤسسات" : "Orgs" },
    { href: "/partner/team", icon: "person", label: locale === "ar" ? "الفريق" : "Team" },
  ] : [];
  const admin = [
    { href: "/admin", icon: "home", label: d.nav.overview },
    { href: "/admin/partners", icon: "person", label: locale === "ar" ? "المزوّدون" : "Providers" },
    { href: "/admin/programs", icon: "grid", label: d.nav.catalogue },
    { href: "/admin/bookings", icon: "calendar", label: d.nav.bookings },
  ].filter(tab => actor && canUseAdminPath(actor, tab.href));
  return <MobileDock family={family} partner={partner} admin={admin} label={d.workspaceNavigation} loading={locale === "ar" ? "جارٍ التحميل" : "Loading"} />;
}
