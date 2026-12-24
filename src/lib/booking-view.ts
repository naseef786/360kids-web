import type { Booking } from "./client";
type DeadlineBooking = Pick<Booking, "state" | "response_due_at" | "payment_due_at"> & {
  review_due_at?: string | null;
  offer?: { expiresAt: string } | null;
};
export function bookingDeadline(booking: DeadlineBooking): string | null {
  if (booking.state === "REQUESTED") return booking.response_due_at;
  if (booking.state === "OFFER_PENDING")
    return booking.offer?.expiresAt ?? null;
  if (booking.state === "PAYMENT_DUE") return booking.payment_due_at;
  if (booking.state === "PAYMENT_CHECKING") return booking.review_due_at ?? null;
  return null;
}
export function bookingIsOverdue(booking: Booking, now: number): boolean {
  const deadline = bookingDeadline(booking);
  return deadline !== null && Date.parse(deadline) <= now;
}
export function operatorBookingAction(
  locale: "en" | "ar",
  state: string,
  role: "partner" | "admin",
): string {
  const ar = locale === "ar";
  switch (state) {
    case "REQUESTED":
      return role === "partner"
        ? ar ? "إجراء المزوّد: راجع التوفر وأجب" : "Your action: review availability & respond"
        : ar ? "بانتظار رد المزوّد" : "Waiting for provider response";
    case "OFFER_PENDING":
      return ar ? "بانتظار رد ولي الأمر على العرض" : "Waiting for parent response";
    case "PAYMENT_DUE":
      return ar ? "بانتظار دفع ولي الأمر" : "Waiting for parent payment";
    case "PAYMENT_CHECKING":
      return role === "admin"
        ? ar ? "إجراء المالية: التحقق من الدفع" : "Finance action: verify payment"
        : ar ? "قيد المراجعة المالية" : "Under finance review";
    case "CONFIRMED":
      return ar ? "لا يلزم إجراء" : "Confirmed · no action needed";
    default:
      return ar ? "مغلق" : "Closed · no action needed";
  }
}

export function paymentStatusLabel(
  status: string,
  locale: "en" | "ar",
): string {
  const key = status.toLowerCase();
  const map =
    locale === "ar"
      ? {
          submitted: "تم تقديم الإثبات، بانتظار التحقق",
          pending: "بانتظار الدفع",
          verified: "تم التحقق",
          failed: "فشل",
          rejected: "مرفوض",
          mismatch: "مبلغ أو مرجع غير مطابق",
          refunded: "مسترد",
          partially_refunded: "مسترد جزئياً",
        }
      : {
          submitted: "Proof submitted · awaiting verification",
          pending: "Pending",
          verified: "Verified",
          failed: "Failed",
          rejected: "Rejected",
          mismatch: "Needs review (mismatch)",
          refunded: "Refunded",
          partially_refunded: "Partially refunded",
        };
  return map[key as keyof typeof map] ?? status.replaceAll("_", " ");
}

export function refundStatusLabel(
  status: string,
  locale: "en" | "ar",
): string {
  const key = status.toLowerCase();
  const map =
    locale === "ar"
      ? {
          pending: "قيد المعالجة",
          requested: "تم طلب الاسترداد",
          approved: "تمت الموافقة",
          processing: "جارٍ الاسترداد",
          completed: "مكتمل",
          failed: "فشل",
          rejected: "مرفوض",
          cancelled: "ملغى",
        }
      : {
          pending: "Pending",
          requested: "Requested",
          approved: "Approved",
          processing: "Processing",
          completed: "Completed",
          failed: "Failed",
          rejected: "Rejected",
          cancelled: "Cancelled",
        };
  return map[key as keyof typeof map] ?? status.replaceAll("_", " ");
}

export function visibleInWorkspace(
  booking: Booking,
  workspace: "family" | "provider" | "admin",
  userId: string | undefined,
  providerIds: string[],
): boolean {
  return workspace === "family"
    ? booking.parent_id === userId
    : workspace === "provider"
      ? providerIds.includes(booking.provider_id)
      : true;
}
