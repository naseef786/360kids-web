import { RequestError } from "./http";
import type { Locale } from "./i18n";

export type ActivityFormValues = {
  providerId: string;
  branchId: string;
  title: string;
  description: string;
  category: string;
  area: string;
  minAge: string;
  maxAge: string;
  price: string;
  capacity: string;
  startsAt: string;
  cutoffAt: string;
  policy: string;
  published: boolean;
};

export type ActivityCreatePayload = {
  providerId: string;
  branchId?: string;
  title: string;
  description: string;
  category: string;
  area: string;
  minAge: number;
  maxAge: number;
  priceFils: number;
  policy: string;
  published: boolean;
  startsAt: string;
  cutoffAt: string;
  capacity: number;
};

export type ActivityFieldKey = keyof Omit<ActivityFormValues, "published">;

export const ACTIVITY_CATEGORIES = [
  "Indoor play",
  "Outdoors",
  "Sports",
  "Arts",
  "Music",
  "Learning",
] as const;

export const EMPTY_ACTIVITY_VALUES: ActivityFormValues = {
  providerId: "",
  branchId: "",
  title: "",
  description: "",
  category: ACTIVITY_CATEGORIES[0],
  area: "",
  minAge: "",
  maxAge: "",
  price: "",
  capacity: "",
  startsAt: "",
  cutoffAt: "",
  policy: "",
  published: false,
};

const DUBAI_LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;

export function parseDubaiLocalToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!DUBAI_LOCAL_RE.test(trimmed)) return null;
  const normalized = trimmed.length === 16 ? `${trimmed}:00` : trimmed;
  const date = new Date(`${normalized}+04:00`);
  if (Number.isNaN(date.getTime())) return null;
  // Reject calendar rollovers such as 2026-02-30.
  const [datePart, timePart] = normalized.split("T");
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const parts = Object.fromEntries(formatted.map((p) => [p.type, p.value]));
  const reconstructedDate = `${parts.year}-${parts.month}-${parts.day}`;
  const hour = parts.hour === "24" ? "00" : parts.hour;
  const reconstructedTime = `${hour}:${parts.minute}:${parts.second}`;
  if (reconstructedDate !== datePart || reconstructedTime !== timePart) return null;
  return date.toISOString();
}

export function formatDubaiInputPreview(value: string, locale: Locale): string {
  const iso = parseDubaiLocalToIso(value);
  if (!iso) return value;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    timeZone: "Asia/Dubai",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export const activityFormCopy = {
  en: {
    createHeading: "Create activity",
    sectionDetails: "Activity details",
    sectionSchedule: "Schedule and places",
    sectionPolicy: "Cancellation policy",
    providerLabel: "Provider organization",
    providerPlaceholder: "Choose an approved provider",
    branchLabel: "Branch",
    branchPlaceholder: "Choose an active branch",
    branchLoading: "Loading authorized branches…",
    branchNone: "No active authorized branch is available for this organization.",
    titleLabel: "Activity title",
    titleExample: "e.g. Junior Robotics Workshop",
    descriptionLabel: "Description",
    descriptionHint: "At least 10 characters explaining what children will do.",
    categoryLabel: "Category",
    areaLabel: "Area",
    areaExample: "e.g. Al Quoz, Dubai",
    minAgeLabel: "Minimum age",
    maxAgeLabel: "Maximum age",
    priceLabel: "Price per child (AED)",
    capacityLabel: "Places available",
    startsAtLabel: "Session starts (Dubai time)",
    cutoffAtLabel: "Request cutoff (Dubai time)",
    cutoffHint: "Requests close at this time. Choose a future time before the session starts.",
    policyLabel: "Cancellation policy",
    policyHint: "At least 10 characters stating your cancellation and refund terms.",
    publishNow: "Publish immediately",
    reviewButton: "Review listing",
    editButton: "Back to edit",
    submitReview: "Submit for review",
    submitAdmin: "Create activity",
    submitting: "Submitting…",
    retryButton: "Retry submission",
    reviewHeading: "Review before submitting",
    reviewNote: "Confirm the Dubai time, price, age range and policy before submitting.",
    summaryTitle: "Please fix the following before continuing:",
    successPartner: "Submitted for review. You can find it in Your listings.",
    successAdminDraft: "Draft activity created. You can review and publish it below.",
    successAdminPublished: "Activity created and published.",
    viewListing: "View created listing",
    createAnother: "Create another activity",
    prevOrgs: "Previous organizations",
    moreOrgs: "More organizations",
    pageOf: (page: number, pages: number) => `Page ${page} of ${pages}`,
    errors: {
      providerRequired: "Choose an approved provider organization.",
      branchRequired: "Choose an active authorized branch.",
      titleRequired: "Enter an activity title (1–200 characters).",
      descriptionShort: "Enter a description of at least 10 characters.",
      categoryRequired: "Choose a category.",
      areaRequired: "Enter the activity area in Dubai.",
      minAgeInvalid: "Minimum age must be a whole number from 0 to 18.",
      maxAgeInvalid: "Maximum age must be a whole number from 0 to 18.",
      ageReversed: "Maximum age must be at least the minimum age.",
      priceInvalid: "Enter a valid AED price greater than 0 (up to 100,000 AED).",
      capacityInvalid: "Places available must be a whole number from 1 to 10,000.",
      startsAtInvalid: "Enter a valid session start date and time in Dubai time.",
      startsAtPast: "Session start time must be in the future (Dubai time).",
      cutoffAtInvalid: "Enter a valid request cutoff date and time in Dubai time.",
      cutoffAtPast: "Request cutoff must be in the future (Dubai time).",
      cutoffOrder: "Request cutoff must be earlier than the session start time.",
      policyShort: "Enter a cancellation policy of at least 10 characters.",
      sessionExpired: "Your session expired. Sign in again to submit this listing; your typed details are still here.",
      forbidden: "You do not have permission to submit a listing for this provider or branch.",
      conflict: "This submission conflicted with an existing request or provider status. Review your details and try again.",
      service: "The service is temporarily unavailable. Your typed details are preserved — please retry.",
    },
  },
  ar: {
    createHeading: "إنشاء نشاط",
    sectionDetails: "تفاصيل النشاط",
    sectionSchedule: "الموعد والأماكن",
    sectionPolicy: "سياسة الإلغاء",
    providerLabel: "المؤسسة المزوّدة",
    providerPlaceholder: "اختر مزوّداً معتمداً",
    branchLabel: "الفرع",
    branchPlaceholder: "اختر فرعاً نشطاً",
    branchLoading: "جاري تحميل الفروع المصرح بها…",
    branchNone: "لا يوجد فرع نشط مصرح به لهذه المؤسسة.",
    titleLabel: "عنوان النشاط",
    titleExample: "مثال: ورشة الروبوتات للناشئين",
    descriptionLabel: "الوصف",
    descriptionHint: "10 أحرف على الأقل توضح ما سيقوم به الأطفال.",
    categoryLabel: "الفئة",
    areaLabel: "المنطقة",
    areaExample: "مثال: القوز، دبي",
    minAgeLabel: "الحد الأدنى للعمر",
    maxAgeLabel: "الحد الأقصى للعمر",
    priceLabel: "السعر لكل طفل (درهم)",
    capacityLabel: "الأماكن المتاحة",
    startsAtLabel: "بداية الجلسة (توقيت دبي)",
    cutoffAtLabel: "آخر موعد للطلبات (توقيت دبي)",
    cutoffHint: "تُغلق الطلبات في هذا الوقت. اختر وقتاً مستقبلياً قبل بدء الجلسة.",
    policyLabel: "سياسة الإلغاء",
    policyHint: "10 أحرف على الأقل توضح شروط الإلغاء والاسترداد.",
    publishNow: "نشر فوراً",
    reviewButton: "مراجعة النشاط",
    editButton: "العودة للتعديل",
    submitReview: "إرسال للمراجعة",
    submitAdmin: "إنشاء النشاط",
    submitting: "جاري الإرسال…",
    retryButton: "إعادة المحاولة",
    reviewHeading: "المراجعة قبل الإرسال",
    reviewNote: "تأكد من توقيت دبي والسعر والفئة العمرية وسياسة الإلغاء قبل الإرسال.",
    summaryTitle: "يرجى تصحيح الحقول التالية قبل المتابعة:",
    successPartner: "تم الإرسال للمراجعة. يمكنك العثور عليه في قوائمك.",
    successAdminDraft: "تم إنشاء مسودة النشاط. يمكنك مراجعتها ونشرها أدناه.",
    successAdminPublished: "تم إنشاء النشاط ونشره.",
    viewListing: "عرض النشاط المُنشأ",
    createAnother: "إنشاء نشاط آخر",
    prevOrgs: "المؤسسات السابقة",
    moreOrgs: "المزيد من المؤسسات",
    pageOf: (page: number, pages: number) => `صفحة ${page} من ${pages}`,
    errors: {
      providerRequired: "اختر مؤسسة مزوّدة معتمدة.",
      branchRequired: "اختر فرعاً نشطاً مصرحاً به.",
      titleRequired: "أدخل عنوان النشاط (1–200 حرف).",
      descriptionShort: "أدخل وصفاً لا يقل عن 10 أحرف.",
      categoryRequired: "اختر فئة النشاط.",
      areaRequired: "أدخل منطقة النشاط في دبي.",
      minAgeInvalid: "يجب أن يكون الحد الأدنى للعمر عدداً صحيحاً من 0 إلى 18.",
      maxAgeInvalid: "يجب أن يكون الحد الأقصى للعمر عدداً صحيحاً من 0 إلى 18.",
      ageReversed: "يجب أن يكون الحد الأقصى للعمر مساوياً للحد الأدنى أو أكبر منه.",
      priceInvalid: "أدخل سعراً صحيحاً بالدرهم أكبر من 0 (حتى 100,000 درهم).",
      capacityInvalid: "يجب أن يكون عدد الأماكن المتاحة عدداً صحيحاً من 1 إلى 10,000.",
      startsAtInvalid: "أدخل تاريخ ووقت بدء جلسة صحيحاً بتوقيت دبي.",
      startsAtPast: "يجب أن يكون وقت بدء الجلسة في المستقبل (توقيت دبي).",
      cutoffAtInvalid: "أدخل تاريخ ووقت إغلاق طلبات صحيحاً بتوقيت دبي.",
      cutoffAtPast: "يجب أن يكون آخر موعد للطلبات في المستقبل (توقيت دبي).",
      cutoffOrder: "يجب أن يكون آخر موعد للطلبات قبل وقت بدء الجلسة.",
      policyShort: "أدخل سياسة إلغاء لا تقل عن 10 أحرف.",
      sessionExpired: "انتهت جلستك. سجّل الدخول مرة أخرى لإرسال هذا النشاط؛ بياناتك المكتوبة ما زالت محفوظة.",
      forbidden: "ليست لديك صلاحية لإرسال نشاط لهذا المزوّد أو الفرع.",
      conflict: "تعارض هذا الإرسال مع طلب سابق أو حالة المزوّد. راجع التفاصيل وحاول مرة أخرى.",
      service: "الخدمة غير متاحة مؤقتاً. تم الاحتفاظ ببياناتك — يرجى إعادة المحاولة.",
    },
  },
} as const;

export function validateActivityDraft(
  values: ActivityFormValues,
  options: {
    locale: Locale;
    requireBranch: boolean;
    admin: boolean;
    nowMs?: number;
  },
):
  | { ok: true; payload: ActivityCreatePayload }
  | { ok: false; fieldErrors: Partial<Record<ActivityFieldKey, string>> } {
  const c = activityFormCopy[options.locale].errors;
  const fieldErrors: Partial<Record<ActivityFieldKey, string>> = {};
  const nowMs = options.nowMs ?? Date.now();

  if (!values.providerId.trim()) fieldErrors.providerId = c.providerRequired;
  if (options.requireBranch && !values.branchId.trim()) fieldErrors.branchId = c.branchRequired;

  const title = values.title.trim();
  if (!title || title.length > 200) fieldErrors.title = c.titleRequired;

  const description = values.description.trim();
  if (description.length < 10 || description.length > 8000) {
    fieldErrors.description = c.descriptionShort;
  }

  const category = values.category.trim();
  if (!category || category.length > 200) fieldErrors.category = c.categoryRequired;

  const area = values.area.trim();
  if (!area || area.length > 200) fieldErrors.area = c.areaRequired;

  const minAge = Number(values.minAge);
  const maxAge = Number(values.maxAge);
  if (values.minAge.trim() === "" || !Number.isInteger(minAge) || minAge < 0 || minAge > 18) {
    fieldErrors.minAge = c.minAgeInvalid;
  }
  if (values.maxAge.trim() === "" || !Number.isInteger(maxAge) || maxAge < 0 || maxAge > 18) {
    fieldErrors.maxAge = c.maxAgeInvalid;
  }
  if (!fieldErrors.minAge && !fieldErrors.maxAge && maxAge < minAge) {
    fieldErrors.maxAge = c.ageReversed;
  }

  const priceNum = Number(values.price);
  const priceFils = Math.round(priceNum * 100);
  if (
    values.price.trim() === "" ||
    !Number.isFinite(priceNum) ||
    !Number.isInteger(priceFils) ||
    priceFils <= 0 ||
    priceFils > 10_000_000
  ) {
    fieldErrors.price = c.priceInvalid;
  }

  const capacity = Number(values.capacity);
  if (values.capacity.trim() === "" || !Number.isInteger(capacity) || capacity < 1 || capacity > 10_000) {
    fieldErrors.capacity = c.capacityInvalid;
  }

  const startsIso = parseDubaiLocalToIso(values.startsAt);
  if (!startsIso) {
    fieldErrors.startsAt = c.startsAtInvalid;
  } else if (Date.parse(startsIso) <= nowMs) {
    fieldErrors.startsAt = c.startsAtPast;
  }

  const cutoffIso = parseDubaiLocalToIso(values.cutoffAt);
  if (!cutoffIso) {
    fieldErrors.cutoffAt = c.cutoffAtInvalid;
  } else {
    if (Date.parse(cutoffIso) <= nowMs) {
      fieldErrors.cutoffAt = c.cutoffAtPast;
    } else if (startsIso && Date.parse(cutoffIso) >= Date.parse(startsIso)) {
      fieldErrors.cutoffAt = c.cutoffOrder;
    }
  }

  const policy = values.policy.trim();
  if (policy.length < 10 || policy.length > 8000) {
    fieldErrors.policy = c.policyShort;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    payload: {
      providerId: values.providerId.trim(),
      ...(values.branchId.trim() ? { branchId: values.branchId.trim() } : {}),
      title,
      description,
      category,
      area,
      minAge,
      maxAge,
      priceFils,
      policy,
      published: options.admin && values.published,
      startsAt: startsIso!,
      cutoffAt: cutoffIso!,
      capacity,
    },
  };
}

export function classifyActivitySubmitError(
  error: unknown,
  locale: Locale,
): {
  kind: "validation" | "auth" | "access" | "conflict" | "service";
  message: string;
  fieldErrors: Partial<Record<ActivityFieldKey, string>>;
  retryable: boolean;
} {
  const c = activityFormCopy[locale].errors;
  if (error instanceof RequestError) {
    if (error.status === 401) {
      return { kind: "auth", message: c.sessionExpired, fieldErrors: {}, retryable: false };
    }
    if (error.status === 403 || error.status === 404) {
      return { kind: "access", message: error.message || c.forbidden, fieldErrors: {}, retryable: false };
    }
    if (error.status === 409) {
      return { kind: "conflict", message: error.message || c.conflict, fieldErrors: {}, retryable: false };
    }
    if (error.status === 422) {
      const mapped: Partial<Record<ActivityFieldKey, string>> = {};
      if (error.fields) {
        for (const [k, v] of Object.entries(error.fields)) {
          const field = k === "priceFils" ? "price" : (k as ActivityFieldKey);
          mapped[field] = v;
        }
      }
      return { kind: "validation", message: error.message, fieldErrors: mapped, retryable: false };
    }
    return { kind: "service", message: c.service, fieldErrors: {}, retryable: true };
  }
  return { kind: "service", message: c.service, fieldErrors: {}, retryable: true };
}
