import type { MetadataRoute } from "next";
import { backend } from "@/lib/server-api";
import { STATIC_SITEMAP_ROUTES, siteUrl } from "@/lib/seo";
import type { Activity, Page } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteUrl();
  const entries: MetadataRoute.Sitemap = STATIC_SITEMAP_ROUTES.map((route) => ({
    url: `${origin}${route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const first = await backend<Page<Activity>>("/activities?page=1&pageSize=100");
    const items = [...first.items];
    const maxPages = Math.min(first.pages || 1, 10);
    for (let page = 2; page <= maxPages; page++) {
      const next = await backend<Page<Activity>>(`/activities?page=${page}&pageSize=100`);
      items.push(...next.items);
    }
    for (const activity of items) {
      if (!activity.published) continue;
      entries.push({
        url: `${origin}/activities/${activity.id}`,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  } catch {
    /* Return static public routes when backend is unavailable during cold start/build. */
  }

  return entries;
}
