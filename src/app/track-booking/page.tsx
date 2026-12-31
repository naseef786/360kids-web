import type { Metadata } from "next";
import { GuestBookingTracker } from "@/components/guest-booking-tracker";
import { Shell, Title } from "@/components/shell";
import { serverDictionary } from "@/lib/server-locale";
import { publicMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await serverDictionary();
  return publicMetadata({
    title: locale === "ar" ? "تتبّع الحجز" : "Track booking",
    description:
      locale === "ar"
        ? "تحقق من حالة طلب الحجز كضيف باستخدام رقم الحجز والبريد الإلكتروني."
        : "Check your guest booking request status using your booking ID and email address.",
    path: "/track-booking",
    locale,
    noIndex: true,
  });
}

export default async function TrackBookingPage() {
  const { locale } = await serverDictionary();
  const ar = locale === "ar";

  return (
    <Shell publicPage>
      <Title title={ar ? "تتبّع الحجز" : "Track booking"}
        note={ar ? "أدخل رقم الحجز والبريد الإلكتروني المستخدم عند تقديم الطلب كضيف." : "Enter the booking ID and the email you used for your guest request."} />
      <GuestBookingTracker locale={locale} />
    </Shell>
  );
}
