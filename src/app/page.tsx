import type { Metadata } from "next";
import { DiscoveryScreen } from "@/components/screens";
import { serverLocale } from "@/lib/server-locale";
import {
  organizationJsonLd,
  publicMetadata,
  safeJsonLd,
  siteUrl,
  websiteJsonLd,
} from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await serverLocale();
  return publicMetadata({
    title:
      locale === "ar"
        ? "أنشطة الأطفال وتجارب العائلات في دبي"
        : "Children's Activities & Family Experiences in Dubai",
    description:
      locale === "ar"
        ? "تصفح أنشطة الرياضة والفنون والعلوم للأطفال في دبي وقدّم طلب حجز بسهولة مع متابعة واضحة لحالة الطلب."
        : "Browse vetted sports, arts, STEM, and swimming activities for kids in Dubai. Request places easily and track every step.",
    path: "/",
    locale,
  });
}

export default function Page() {
  const origin = siteUrl();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationJsonLd(origin)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd(origin)) }}
      />
      <DiscoveryScreen />
    </>
  );
}
