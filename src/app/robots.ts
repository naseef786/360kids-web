import type { MetadataRoute } from "next";
import { PRIVATE_ROBOTS_PATHS, indexingEnabled, siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const origin = siteUrl();
  if (!indexingEnabled()) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
      sitemap: `${origin}/sitemap.xml`,
    };
  }
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/parent/activities", "/activities/", "/partner/apply", "/about", "/contact", "/faq", "/terms", "/privacy"],
      disallow: [...PRIVATE_ROBOTS_PATHS],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
