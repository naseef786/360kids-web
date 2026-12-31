export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};
export type Identity = {
  id: string;
  email: string;
  role: string;
  roles: string[];
  active: boolean;
  capabilities?: string[];
  assuranceLevel?: "aal1" | "aal2";
  emailVerified?: boolean;
};
export type Session = {
  id: string;
  starts_at: string;
  cutoff_at: string;
  capacity: number;
  allocated: number;
};
export type Activity = {
  is_saved?: boolean;
  version: number;
  id: string;
  provider_id: string;
  provider_name: string;
  title: string;
  description: string;
  category: string;
  area: string;
  min_age: number;
  max_age: number;
  price_fils: number;
  policy: string;
  published: boolean;
  sessions?: Session[];
};
export type Child = {
  id: string;
  first_name: string;
  surname: string;
  birth_date: string | null;
  age_years: number | null;
  age_recorded_on: string | null;
  area: string | null;
};
export type SubscriptionPlan = {
  id: string;
  code: "discover" | "spotlight" | "signature";
  name: string;
  version: number;
  annual_price_fils: number;
  tax_bps: number;
  tax_fils: number;
  total_fils: number;
  promotion_slots: number;
  term_months: number;
  published: boolean;
};
export type SelectedPlanSnapshot = {
  id: string;
  code: "discover" | "spotlight" | "signature";
  name: string;
  version: number;
  annualPriceFils: number;
  taxBps: number;
  taxFils: number;
  totalFils: number;
  promotionSlots: number;
  termMonths: number;
  capturedAt: string;
};
export type Provider = {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  status: string;
  legal_name?: string | null;
  trade_license_number?: string | null;
  business_email?: string | null;
  business_phone?: string | null;
  website_url?: string | null;
  area?: string | null;
  address?: string | null;
  contact_name?: string | null;
  categories?: string[] | null;
  selected_plan_id?: string | null;
  selected_plan_snapshot?: SelectedPlanSnapshot | null;
  review_reason?: string | null;
  reviewed_at?: string | null;
};
export type Member = {
  user_id: string;
  email: string;
  role: string;
  active: boolean;
};
export type Branch = {
  id: string;
  provider_id: string;
  name: string;
  active: boolean;
};
export type BranchRole = {
  user_id: string;
  role: "branch_manager" | "booking_staff" | "content_staff";
  active: boolean;
  email: string;
};
export type BookingAssignment = {
  user_id: string;
  email: string;
};
export type Booking = {
  id: string;
  parent_id: string | null;
  provider_id: string;
  session_id: string;
  activity_id: string;
  state: string;
  version: number;
  amount_fils: number;
  quantity: number;
  response_due_at: string;
  payment_due_at: string | null;
  review_due_at?: string | null;
  guest_contact?: { name: string; email: string } | null;
  snapshot: {
    title: string;
    provider: string;
    startsAt: string;
    policy: string;
    listingVersion?: number;
    unitPriceFils?: number;
    children: { id?: string; firstName: string; surname?: string | null; age?: number | null; eligible?: boolean }[];
  };
  offer: {
    amountFils: number;
    reason?: string;
    expiresAt: string;
    sessionId?: string;
    startsAt?: string;
    childIds?: string[];
    allocations?: Record<string, number>;
  } | null;
  payments?: { status: string; reference: string }[] | null;
  refunds?: { status: string; amount_fils: number }[] | null;
};
export type Operations = {
  counts: {
    pending_providers: number;
    draft_activities: number;
    open_requests: number;
    pending_refunds: number;
  };
  financeEnabled: boolean;
  whatsappEnabled: boolean;
};
export const money = (fils: number, locale: "en" | "ar" = "en") =>
  new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", { style: "currency", currency: "AED" }).format(
    fils / 100,
  );
export const dateTime = (value: string, locale: "en" | "ar" = "en") =>
  new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dubai",
  }).format(new Date(value));
export const stateLabel = (state: string, locale: "en" | "ar" = "en") =>
  (locale === "ar" ? {
    REQUESTED: "بانتظار المزود",
    OFFER_PENDING: "العرض جاهز",
    PAYMENT_DUE: "بانتظار الدفع",
    PAYMENT_CHECKING: "الدفع قيد المراجعة",
    CONFIRMED: "مؤكد",
    DECLINED: "مرفوض",
    EXPIRED: "منتهي",
    CANCELLED: "ملغى",
  } : {
    REQUESTED: "Awaiting provider",
    OFFER_PENDING: "Offer ready",
    PAYMENT_DUE: "Awaiting payment",
    PAYMENT_CHECKING: "Payment under review",
    CONFIRMED: "Confirmed",
    DECLINED: "Declined",
    EXPIRED: "Expired",
    CANCELLED: "Cancelled",
  })[state as "REQUESTED"] ?? state;
