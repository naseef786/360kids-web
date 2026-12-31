import type { Metadata } from "next";
import type { Locale } from "./i18n";
import type { Activity, Session } from "./types";

const DEFAULT_SITE_URL = "https://360kidsactivity.com";

export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const raw = (env.NEXT_PUBLIC_SITE_URL || env.SITE_URL || "").trim();
  if (!raw) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === "https:" ||
      (parsed.protocol === "http:" &&
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"))
    ) {
      return parsed.origin;
    }
  } catch {
    /* Fall back to canonical production domain on malformed env values. */
  }
  return DEFAULT_SITE_URL;
}

/** Fail-closed: search indexing stays disabled until explicitly enabled on production. */
export function indexingEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.SEO_INDEXING_ENABLED === "true";
}

export function robotsPolicy(
  allowIndex: boolean,
  env: Record<string, string | undefined> = process.env,
): Metadata["robots"] {
  if (!allowIndex || !indexingEnabled(env)) {
    return { index: false, follow: false };
  }
  return {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  };
}

export function activityOgImage(category?: string | null): string {
  const value = (category ?? "").toLowerCase();
  if (/(sport|swim|dance|fitness|football|martial|gym)/.test(value)) {
    return "/activities/movement.jpg";
  }
  if (/(art|craft|music|drama|paint|creative|pottery)/.test(value)) {
    return "/activities/creativity.jpg";
  }
  return "/activities/discovery.jpg";
}

export function truncateDescription(raw: string, max = 160): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max - 1);
  const boundary = sliced.lastIndexOf(" ");
  return `${(boundary > max * 0.6 ? sliced.slice(0, boundary) : sliced).trimEnd()}…`;
}

export function publicMetadata({
  title,
  description,
  path,
  locale = "en",
  image = "/activities/discovery.jpg",
  noIndex = false,
  env = process.env,
}: {
  title: string;
  description: string;
  path: string;
  locale?: Locale;
  image?: string;
  noIndex?: boolean;
  env?: Record<string, string | undefined>;
}): Metadata {
  const origin = siteUrl(env);
  const canonical = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = `${origin}${canonical}`;
  const desc = truncateDescription(description, 160);
  const absoluteImage = image.startsWith("http") ? image : `${origin}${image}`;
  return {
    title,
    description: desc,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      siteName: "360 Kids Activity",
      locale: locale === "ar" ? "ar_AE" : "en_AE",
      alternateLocale: locale === "ar" ? ["en_AE"] : ["ar_AE"],
      title,
      description: desc,
      url: fullUrl,
      images: [
        {
          url: absoluteImage,
          width: 1024,
          height: 600,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: [absoluteImage],
    },
    robots: robotsPolicy(!noIndex, env),
  };
}

/** Escape characters that could break out of a <script type="application/ld+json"> block. */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function organizationJsonLd(origin: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "360 Kids Activity",
    url: origin,
    logo: `${origin}/brand/360-kids-logo.webp`,
    email: "info@360kidsactivity.com",
    telephone: "+971 55 888 3305",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Dubai",
      addressCountry: "AE",
    },
    areaServed: {
      "@type": "City",
      name: "Dubai",
    },
  };
}

export function websiteJsonLd(origin: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "360 Kids Activity",
    url: origin,
    inLanguage: ["en", "ar"],
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${origin}/parent/activities?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function activityJsonLd(
  activity: Activity,
  origin: string,
  sessions: Session[] = [],
) {
  const url = `${origin}/activities/${activity.id}`;
  const upcoming = sessions
    .filter((s) => s.starts_at && Number.isFinite(Date.parse(s.starts_at)))
    .slice(0, 5)
    .map((s) => ({
      "@type": "CourseInstance",
      courseMode: "Onsite",
      startDate: s.starts_at,
      location: {
        "@type": "Place",
        name: `${activity.area}, Dubai, UAE`,
        address: {
          "@type": "PostalAddress",
          addressLocality: activity.area,
          addressRegion: "Dubai",
          addressCountry: "AE",
        },
      },
    }));
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: activity.title,
    description: truncateDescription(activity.description, 300),
    url,
    image: `${origin}${activityOgImage(activity.category)}`,
    inLanguage: ["en", "ar"],
    isAccessibleForFree: false,
    educationalLevel: `Ages ${activity.min_age}–${activity.max_age}`,
    provider: {
      "@type": "Organization",
      name: activity.provider_name,
    },
    audience: {
      "@type": "PeopleAudience",
      suggestedMinAge: activity.min_age,
      suggestedMaxAge: activity.max_age,
    },
    areaServed: {
      "@type": "Place",
      name: `${activity.area}, Dubai, UAE`,
    },
    offers: {
      "@type": "Offer",
      price: (activity.price_fils / 100).toFixed(2),
      priceCurrency: "AED",
      availability: "https://schema.org/PreOrder",
      url,
    },
    ...(upcoming.length ? { hasCourseInstance: upcoming } : {}),
  };
}

export function collectionPageJsonLd(origin: string, locale: Locale = "en") {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name:
      locale === "ar"
        ? "استكشف أنشطة الأطفال في دبي"
        : "Explore Children's Activities in Dubai",
    url: `${origin}/parent/activities`,
    inLanguage: locale,
    isPartOf: {
      "@type": "WebSite",
      name: "360 Kids Activity",
      url: origin,
    },
  };
}

export function breadcrumbJsonLd(
  items: Array<{ name: string; path: string }>,
  origin: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${origin}${item.path.startsWith("/") ? item.path : `/${item.path}`}`,
    })),
  };
}

export const PRIVATE_ROBOTS_PATHS = [
  "/api/",
  "/admin/",
  "/partner/",
  "/parent/basket",
  "/parent/bookings",
  "/parent/profile",
  "/parent/saved",
  "/parent/notifications",
  "/parent/support",
  "/account/",
  "/auth/",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/access-denied",
  "/preview",
  "/track-booking",
] as const;

export const STATIC_SITEMAP_ROUTES: Array<{
  path: string;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
}> = [
  { path: "/", changeFrequency: "daily", priority: 1.0 },
  { path: "/parent/activities", changeFrequency: "daily", priority: 0.9 },
  { path: "/partner/apply", changeFrequency: "monthly", priority: 0.7 },
  { path: "/about", changeFrequency: "monthly", priority: 0.6 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.6 },
  { path: "/faq", changeFrequency: "weekly", priority: 0.6 },
  { path: "/terms", changeFrequency: "monthly", priority: 0.4 },
  { path: "/privacy", changeFrequency: "monthly", priority: 0.4 },
];
