import test from "node:test";
import assert from "node:assert/strict";
import {
  activityJsonLd,
  activityOgImage,
  breadcrumbJsonLd,
  indexingEnabled,
  organizationJsonLd,
  publicMetadata,
  robotsPolicy,
  safeJsonLd,
  siteUrl,
  truncateDescription,
  websiteJsonLd,
} from "../src/lib/seo";
import robots from "../src/app/robots";

test("SEO indexing guard is fail-closed by default and allows production only when explicitly enabled", () => {
  assert.equal(indexingEnabled({}), false);
  assert.equal(indexingEnabled({ SEO_INDEXING_ENABLED: "false" }), false);
  assert.equal(indexingEnabled({ SEO_INDEXING_ENABLED: "true" }), true);

  assert.deepEqual(robotsPolicy(true, {}), { index: false, follow: false });
  assert.deepEqual(robotsPolicy(false, { SEO_INDEXING_ENABLED: "true" }), {
    index: false,
    follow: false,
  });
  const enabled = robotsPolicy(true, { SEO_INDEXING_ENABLED: "true" }) as {
    index: boolean;
    follow: boolean;
  };
  assert.equal(enabled.index, true);
  assert.equal(enabled.follow, true);
});

test("siteUrl validates origin and falls back safely to production domain", () => {
  assert.equal(siteUrl({}), "https://360kidsactivity.com");
  assert.equal(
    siteUrl({ NEXT_PUBLIC_SITE_URL: "https://staging.360kidsactivity.com/subpath" }),
    "https://staging.360kidsactivity.com",
  );
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: "http://evil.example" }), "https://360kidsactivity.com");
  assert.equal(siteUrl({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }), "http://localhost:3000");
});

test("robots.ts disallows everything when indexing disabled and protects private routes when enabled", () => {
  const prev = process.env.SEO_INDEXING_ENABLED;
  try {
    delete process.env.SEO_INDEXING_ENABLED;
    const blocked = robots();
    assert.deepEqual(blocked.rules, { userAgent: "*", disallow: "/" });

    process.env.SEO_INDEXING_ENABLED = "true";
    const open = robots();
    const rule = open.rules as { allow?: string[]; disallow?: string[] };
    assert.ok(rule.allow?.includes("/parent/activities"));
    assert.ok(rule.allow?.includes("/partner/apply"));
    assert.ok(rule.disallow?.includes("/admin/"));
    assert.ok(rule.disallow?.includes("/partner/"));
    assert.ok(rule.disallow?.includes("/parent/bookings"));
    assert.ok(rule.disallow?.includes("/api/"));
    assert.ok(rule.disallow?.includes("/track-booking"));
    assert.equal(typeof open.sitemap, "string");
    assert.ok(String(open.sitemap).endsWith("/sitemap.xml"));
  } finally {
    if (prev === undefined) delete process.env.SEO_INDEXING_ENABLED;
    else process.env.SEO_INDEXING_ENABLED = prev;
  }
});

test("safeJsonLd escapes HTML-sensitive characters and builders produce clean schema.org data", () => {
  const raw = safeJsonLd({ name: '</script><script>alert("xss")</script>&test' });
  assert.ok(!raw.includes("</script>"));
  assert.ok(raw.includes("\\u003c/script\\u003e"));
  assert.ok(raw.includes("\\u0026test"));

  const org = organizationJsonLd("https://360kidsactivity.com");
  assert.equal(org["@type"], "Organization");
  assert.equal(org.address.addressLocality, "Dubai");

  const web = websiteJsonLd("https://360kidsactivity.com");
  assert.equal(web["@type"], "WebSite");
  assert.ok(web.potentialAction.target.urlTemplate.includes("q={search_term_string}"));

  const course = activityJsonLd(
    {
      id: "11111111-1111-1111-1111-111111111111",
      provider_id: "22222222-2222-2222-2222-222222222222",
      provider_name: "Dubai Robotics Academy",
      title: "Junior Robotics",
      description: "Build robots in Dubai Marina.",
      category: "STEM",
      area: "Dubai Marina",
      min_age: 6,
      max_age: 14,
      price_fils: 15000,
      policy: "Full refund up to 48 hours",
      published: true,
      version: 1,
    },
    "https://360kidsactivity.com",
  );
  assert.equal(course["@type"], "Course");
  assert.equal(course.offers.price, "150.00");
  assert.equal(course.offers.priceCurrency, "AED");
  assert.equal(course.audience.suggestedMinAge, 6);
  assert.equal(activityOgImage("Swimming"), "/activities/movement.jpg");
  assert.equal(activityOgImage("Arts & Crafts"), "/activities/creativity.jpg");
  assert.equal(activityOgImage("STEM"), "/activities/discovery.jpg");

  const crumbs = breadcrumbJsonLd(
    [
      { name: "Home", path: "/" },
      { name: "Activities", path: "/parent/activities" },
    ],
    "https://360kidsactivity.com",
  );
  assert.equal(crumbs.itemListElement.length, 2);
});

test("publicMetadata configures canonical, Open Graph, Twitter, and Arabic locale cleanly", () => {
  const meta = publicMetadata({
    title: "أنشطة الأطفال في دبي",
    description: "وصف قصير ".repeat(40),
    path: "/parent/activities",
    locale: "ar",
    env: { SEO_INDEXING_ENABLED: "true", NEXT_PUBLIC_SITE_URL: "https://360kidsactivity.com" },
  });
  assert.equal(meta.alternates?.canonical, "/parent/activities");
  assert.equal(meta.openGraph?.locale, "ar_AE");
  assert.equal((meta.twitter as { card?: string })?.card, "summary_large_image");
  assert.ok((meta.description ?? "").length <= 160);
  assert.ok(truncateDescription("Short text").length === 10);
});
