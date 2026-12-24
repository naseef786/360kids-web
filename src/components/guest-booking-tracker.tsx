"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { lastGuestBookingKey } from "@/lib/booking-intent";
import { errorMessage, request, RequestError } from "@/lib/client-api";
import type { Locale } from "@/lib/i18n";
import { bookingStatusCopy, parentCopy } from "@/lib/parent-copy";
import { dateTime, stateLabel } from "@/lib/types";
import { RecommendedActivities, type RecommendationResponse } from "./recommended-activities";

type GuestStatus = {
  id: string;
  title: string;
  state: string;
  startsAt: string;
  deadline: string | null;
};

export function GuestBookingTracker({ locale }: { locale: Locale }) {
  const ar = locale === "ar";
  const copy = parentCopy[locale].booking;
  const idInput = useRef<HTMLInputElement>(null);
  const [booking, setBooking] = useState<GuestStatus | null>(null);
  const [alternatives, setAlternatives] = useState<RecommendationResponse | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    try {
      const lastId = localStorage.getItem(lastGuestBookingKey);
      if (lastId && idInput.current && !idInput.current.value) idInput.current.value = lastId;
    } catch { /* The booking ID can still be entered manually. */ }
  }, []);

  async function track(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    setBooking(null);
    setAlternatives(null);
    try {
      const result = await request<GuestStatus>("/guest-bookings/track", "POST", {
        bookingId: data.get("bookingId"),
        contactEmail: data.get("contactEmail"),
      });
      setBooking(result);
      if (["DECLINED", "EXPIRED"].includes(result.state)) {
        const recs = await request<RecommendationResponse>("/recommendations?limit=4", "GET").catch(() => null);
        if (recs) setAlternatives(recs);
      }
    } catch (failure) {
      setError(failure instanceof RequestError && [404, 422].includes(failure.status)
        ? ar ? "تحقق من رقم الحجز والبريد الإلكتروني الذي استخدمته عند تقديم الطلب." : "Check the booking ID and the email you used for the request."
        : errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  const status = booking && bookingStatusCopy(locale, booking.state);
  const needsSupport = booking && ["OFFER_PENDING", "PAYMENT_DUE"].includes(booking.state);

  return (
    <div className="form-stack">
      <form onSubmit={track} className="panel form-stack" aria-busy={pending}>
        <fieldset className="form-fields" disabled={pending}>
          <label>{ar ? "رقم الحجز" : "Booking ID"}
            <input ref={idInput} name="bookingId" required maxLength={64} autoComplete="off" dir="ltr" />
          </label>
          <label>{ar ? "البريد الإلكتروني للتواصل" : "Contact email"}
            <input name="contactEmail" type="email" required maxLength={254} autoComplete="email" dir="ltr" />
          </label>
        </fieldset>
        <button className="btn" disabled={pending}>
          {pending ? (ar ? "جارٍ التحقق…" : "Checking…") : (ar ? "تحقق من الحالة" : "Check status")}
        </button>
        {error && <p className="notice error" role="alert">{error}</p>}
      </form>
      <div aria-live="polite">
        {booking && status && (
          <section className="panel form-stack">
            <h2>{booking.title}</h2>
            <p>{dateTime(booking.startsAt, locale)} ({copy.dubaiTime})</p>
            <p><strong>{stateLabel(booking.state, locale)}</strong></p>
            <dl className="status-summary">
              <div><dt>{copy.placeStatus}</dt><dd>{status.place}</dd></div>
              <div><dt>{copy.requiredAction}</dt><dd>{needsSupport
                ? <Link href="/contact">{ar ? "تواصل مع الدعم واذكر رقم الحجز" : "Contact support with your booking ID"}</Link>
                : status.action}</dd></div>
              <div><dt>{copy.deadline}</dt><dd>{booking.deadline ? dateTime(booking.deadline, locale) : copy.noDeadline}</dd></div>
            </dl>
          </section>
        )}
        {booking && ["DECLINED", "EXPIRED"].includes(booking.state) && alternatives && (
          <RecommendedActivities
            items={alternatives.items}
            locale={locale}
            multiAgeMismatch={alternatives.multi_age_mismatch}
            trigger={booking.state === "EXPIRED" ? "expired_booking" : "declined_booking"}
            heading={
              booking.state === "EXPIRED"
                ? ar ? "انتهت صلاحية الطلب — استكشف خيارات أخرى" : "Request expired — explore other options"
                : ar ? "استكشف أنشطة أخرى" : "Explore other activities"
            }
          />
        )}
      </div>
    </div>
  );
}
