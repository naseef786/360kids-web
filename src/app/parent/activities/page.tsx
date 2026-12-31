import type { Metadata } from "next";
import { CatalogueScreen } from "@/components/screens";
import type { Search } from "@/lib/page-query";
import { serverLocale } from "@/lib/server-locale";
import {
  breadcrumbJsonLd,
  collectionPageJsonLd,
  publicMetadata,
  safeJsonLd,
  siteUrl,
} from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await serverLocale();
  return publicMetadata({
    title: locale === "ar" ? "استكشف أنشطة الأطفال في دبي" : "Explore Children's Activities in Dubai",
    description:
      locale === "ar"
        ? "صفّ الأنشطة حسب العمر والمنطقة والفئة في دبي واختر الموعد المناسب لطفلك."
        : "Filter kids' activities by age, Dubai neighbourhood, and category to request the right session for your family.",
    path: "/parent/activities",
    locale,
  });
}

export default async function Page({ searchParams }: { searchParams: Search }) {
  const locale = await serverLocale();
  const origin = siteUrl();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(collectionPageJsonLd(origin, locale)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(
            breadcrumbJsonLd(
              [
                { name: "Home", path: "/" },
                { name: "Activities", path: "/parent/activities" },
              ],
              origin,
            ),
          ),
        }}
      />
      <CatalogueScreen searchParams={searchParams} />
    </>
  );
}
