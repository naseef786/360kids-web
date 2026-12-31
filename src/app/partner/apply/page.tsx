import type { Metadata } from "next";
import { OrganizationsScreen } from "@/components/screens";
import type { Search } from "@/lib/page-query";
import { serverLocale } from "@/lib/server-locale";
import { publicMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await serverLocale();
  return publicMetadata({
    title: locale === "ar" ? "كن شريكاً مع 360 Kids Activity" : "Become a 360 Kids Partner",
    description:
      locale === "ar"
        ? "قدّم طلب انضمام مؤسستك واختر إحدى الباقات السنوية المنشورة للوصول إلى العائلات في دبي."
        : "Register your children's activity business and choose a published annual package to reach families across Dubai.",
    path: "/partner/apply",
    locale,
  });
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return <OrganizationsScreen searchParams={searchParams} apply />;
}
