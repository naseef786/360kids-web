import { GuestBookingTracker } from "@/components/guest-booking-tracker";
import { Shell, Title } from "@/components/shell";
import { serverDictionary } from "@/lib/server-locale";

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
