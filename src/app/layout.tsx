import type { Metadata, Viewport } from "next";
import "./globals.css";
import "@/components/workspace.css";
import "@/components/connected.css";
import { Suspense } from "react";
import { MobileNavigation } from "@/components/mobile-dock";
import { serverLocale } from "@/lib/server-locale";
import { robotsPolicy, siteUrl } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await serverLocale();
  const origin = siteUrl();
  const ar = locale === "ar";
  const defaultTitle = ar
    ? "360 Kids Activity — أنشطة الأطفال في دبي"
    : "360 Kids Activity — Children's Activities in Dubai";
  const description = ar
    ? "اكتشف واطلب أفضل الأنشطة والدروس والتجارب العائلية للأطفال من عمر 0 إلى 16 عاماً في دبي."
    : "Discover and request children's classes, sports, arts, and family experiences for ages 0–16 across Dubai.";
  return {
    metadataBase: new URL(origin),
    title: {
      default: defaultTitle,
      template: "%s | 360 Kids Activity",
    },
    description,
    applicationName: "360 Kids Activity",
    icons: {
      icon: "/brand/360-kids-logo.webp",
      shortcut: "/brand/360-kids-logo.webp",
      apple: "/brand/360-kids-logo.webp",
    },
    openGraph: {
      type: "website",
      siteName: "360 Kids Activity",
      locale: ar ? "ar_AE" : "en_AE",
      alternateLocale: ar ? ["en_AE"] : ["ar_AE"],
      title: defaultTitle,
      description,
      url: origin,
      images: [
        {
          url: `${origin}/activities/discovery.jpg`,
          width: 1024,
          height: 600,
          alt: "360 Kids Activity",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
      images: [`${origin}/activities/discovery.jpg`],
    },
    robots: robotsPolicy(true),
  };
}
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F5A300",
};
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await serverLocale();
  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      data-scroll-behavior="smooth"
    >
      <body>
        {children}
        <Suspense fallback={null}><MobileNavigation /></Suspense>
      </body>
    </html>
  );
}
