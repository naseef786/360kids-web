import type { Metadata } from "next";
import { ActivityScreen } from "@/components/screens";
import { backend } from "@/lib/server-api";
import { serverLocale } from "@/lib/server-locale";
import {
  activityJsonLd,
  activityOgImage,
  breadcrumbJsonLd,
  publicMetadata,
  safeJsonLd,
  siteUrl,
} from "@/lib/seo";
import type { Activity } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const locale = await serverLocale();
  try {
    const activity = await backend<Activity>(`/activities/${id}`);
    if (!activity.published) {
      return publicMetadata({
        title: locale === "ar" ? "نشاط غير متاح" : "Activity unavailable",
        description: locale === "ar" ? "هذا النشاط غير متاح حالياً." : "This activity is currently unavailable.",
        path: `/activities/${id}`,
        locale,
        noIndex: true,
      });
    }
    return publicMetadata({
      title: `${activity.title} · ${activity.area}`,
      description: `${activity.description} ${locale === "ar" ? "الأعمار" : "Ages"} ${activity.min_age}–${activity.max_age} · AED ${(activity.price_fils / 100).toFixed(2)}`,
      path: `/activities/${id}`,
      locale,
      image: activityOgImage(activity.category),
    });
  } catch {
    return publicMetadata({
      title: locale === "ar" ? "نشاط غير متاح" : "Activity unavailable",
      description: locale === "ar" ? "تعذّر العثور على هذا النشاط." : "We could not load this activity.",
      path: `/activities/${id}`,
      locale,
      noIndex: true,
    });
  }
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const origin = siteUrl();
  const activity = await backend<Activity>(`/activities/${id}`).catch(() => null);
  return (
    <>
      {activity?.published && (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: safeJsonLd(activityJsonLd(activity, origin)),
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
                    { name: activity.title, path: `/activities/${activity.id}` },
                  ],
                  origin,
                ),
              ),
            }}
          />
        </>
      )}
      <ActivityScreen id={id} />
    </>
  );
}
