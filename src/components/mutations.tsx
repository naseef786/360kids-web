"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "./icon";
import { request, errorMessage, RequestError } from "@/lib/client-api";
import type {
  Activity,
  Booking,
  BookingAssignment,
  Branch,
  Child,
  Page,
  Provider,
  Session,
  SubscriptionPlan,
  Identity,
} from "@/lib/types";
import {
  ACTIVITY_CATEGORIES,
  EMPTY_ACTIVITY_VALUES,
  activityFormCopy,
  classifyActivitySubmitError,
  formatDubaiInputPreview,
  validateActivityDraft,
  type ActivityFieldKey,
  type ActivityFormValues,
} from "@/lib/activity-form";
import { bookingControls } from "@/lib/permissions";
import { StepUpNotice } from "./step-up-notice";
import { money, dateTime } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import type { ParentCopy } from "@/lib/parent-copy";
import { clearBookingIntent, lastGuestBookingKey, readBookingIntent, saveBookingIntent } from "@/lib/booking-intent";
import { addBasketItem } from "@/lib/basket";
export function MutationForm<Result = unknown>({
  children,
  submit,
  onSuccess,
  reset = false,
  label = "Save",
  className = "form-stack",
  disabled = false,
  submitDisabled = false,
  intent,
  pendingLabel = "Saving…",
  successMessage = "Saved successfully.",
}: {
  children?: React.ReactNode;
  submit: (data: FormData, key: string) => Promise<Result>;
  onSuccess?: (result: Result) => void | Promise<void>;
  reset?: boolean;
  label?: string;
  className?: string;
  disabled?: boolean;
  submitDisabled?: boolean;
  intent?: unknown;
  pendingLabel?: string;
  successMessage?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(false);
  const retry = useRef<{ fingerprint: string; key: string } | null>(null);
  const sending = useRef(false);
  async function handle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(sending.current || disabled || submitDisabled) return;
    sending.current = true;
    const form = event.currentTarget,
      data = new FormData(form),
      fingerprint = JSON.stringify([[...data], intent]);
    if (retry.current?.fingerprint !== fingerprint)
      retry.current = { fingerprint, key: crypto.randomUUID() };
    setPending(true);
    setError("");
    setSuccess(false);
    try {
      const result = await submit(data, retry.current!.key);
      retry.current = null;
      if (reset) form.reset();
      setSuccess(true);
      router.refresh();
      await onSuccess?.(result);
    } catch (e) {
      if(e instanceof RequestError && e.status < 500 && ![408,429].includes(e.status)) retry.current = null;
      setError(errorMessage(e));
    } finally {
      sending.current = false;
      setPending(false);
    }
  }
  return (
    <form className={className} onSubmit={handle} aria-busy={pending}>
      <fieldset disabled={pending || disabled} className="form-fields">
        {children}
      </fieldset>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="notice success" role="status">
          {successMessage}
        </p>
      )}
      <button className="btn" disabled={pending || disabled || submitDisabled}>
        {pending ? pendingLabel : label}
      </button>
    </form>
  );
}
export function SaveButton({
  id,
  initial = false,
  cardTitle,
  locale = "en",
}: {
  id: string;
  initial?: boolean;
  cardTitle?: string;
  locale?: Locale;
}) {
  const [saved, setSaved] = useState(initial),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [needsSignIn,setNeedsSignIn] = useState(false);
  const router = useRouter();
  const saveLabel = locale === "ar" ? "حفظ النشاط" : "Save activity";
  const label = pending ? (locale === "ar" ? "جارٍ الحفظ…" : "Saving…")
    : saved ? (locale === "ar" ? "إزالة من المحفوظات" : "Remove saved") : saveLabel;
  return (
    <div className={cardTitle ? "programme-save" : undefined}>
      <button
        className={cardTitle ? "save-heart" : "btn outline small"}
        type="button"
        aria-label={cardTitle ? `${saveLabel} · ${cardTitle}` : undefined}
        title={cardTitle ? label : undefined}
        disabled={pending}
        aria-pressed={saved}
        onClick={async () => {
          setPending(true);
          setError("");
          setNeedsSignIn(false);
          try {
            await request(`/saved/${id}`, "PUT", { saved: !saved });
            setSaved(!saved);
            router.refresh();
          } catch (e) {
            setNeedsSignIn(e instanceof RequestError && e.status === 401);
            setError(errorMessage(e));
          } finally {
            setPending(false);
          }
        }}
      >
        {cardTitle ? <Icon name="heart" /> : label}
      </button>
      {error && (
        <p role="alert" className="notice error">
          {error} {needsSignIn && <Link href={`/login?next=${encodeURIComponent(`/activities/${id}`)}`}>{locale === "ar" ? "تسجيل الدخول" : "Sign in"}</Link>}
        </p>
      )}
    </div>
  );
}
export function ChildEditor({ child, locale = "en" }: { child?: Child; locale?: Locale }) {
  const ar = locale === "ar";
  return (
    <MutationForm
      label={child ? (ar ? "حفظ التغييرات" : "Save changes") : (ar ? "إضافة طفل" : "Add child")}
      reset={!child}
      submit={(data) =>
        request(
          child ? `/children/${child.id}` : "/children",
          child ? "PUT" : "POST",
          {
            firstName: data.get("firstName"),
            surname: data.get("surname"),
            birthDate: data.get("birthDate"),
            area: data.get("area"),
          },
        )
      }
    >
      <div className="form-grid">
        <label>
          {ar ? "الاسم الأول" : "Preferred first name"}
          <input
            name="firstName"
            defaultValue={child?.first_name}
            required
            maxLength={200}
          />
        </label>
        <label>
          {ar ? "اسم العائلة" : "Surname"}
          <input name="surname" defaultValue={child?.surname} maxLength={200} required />
        </label>
        <label>
          {ar ? "تاريخ الميلاد" : "Birth date"}
          <input
            name="birthDate"
            type="date"
            max={new Intl.DateTimeFormat("en-CA", {
              timeZone: "Asia/Dubai",
            }).format(new Date())}
            defaultValue={child?.birth_date?.slice(0, 10)}
            required
          />
        </label>
        <label>
          {ar ? "المنطقة السكنية" : "Home area"}
          <input name="area" defaultValue={child?.area ?? ""} maxLength={200} required />
        </label>
      </div>
      <p className="fine-print">
        {ar
          ? "نستخدم هذه البيانات للتحقق من ملاءمة العمر وإظهار الأنشطة القريبة."
          : "We use these details to check age eligibility and show nearby activities."}
      </p>
    </MutationForm>
  );
}
export function BookingRequest({
  activity,
  childrenPage,
  sessionsPage,
  signedIn,
  emailVerified,
  locale,
  copy,
  demoMode = false,
}: {
  activity: Activity;
  childrenPage: Page<Child> | null;
  sessionsPage: Page<Session>;
  signedIn: boolean;
  emailVerified: boolean;
  locale: Locale;
  copy: ParentCopy["request"];
  demoMode?: boolean;
}) {
  const router = useRouter();
  const [children, setChildren] = useState(childrenPage),
    [basketNote, setBasketNote] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const [sessionPage, setSessionPage] = useState(sessionsPage),
    [sessionId, setSessionId] = useState("");
  const [childCount, setChildCount] = useState(1);
  const [guestBookingId, setGuestBookingId] = useState("");
  const [restoredChildCount, setRestoredChildCount] = useState<number | null>(null);
  const sessions = sessionPage.items;
  useEffect(() => {
    let active = true;
    try {
      const draft = readBookingIntent(localStorage, activity.id);
      if (!draft) return;
      const restore = async () => {
        const page: Page<Session> = draft.sessionPage === sessionsPage.page ? sessionsPage :
          await request(`/activities/${activity.id}/sessions?page=${draft.sessionPage}&pageSize=10`);
        if (!active) return;
        const session = page.items.find((item) => item.id === draft.sessionId);
        if (!session || session.capacity - session.allocated < 1) {
          clearBookingIntent(localStorage, activity.id);
          return;
        }
        setSessionPage(page);
        setSessionId(session.id);
        setChildCount(draft.childCount);
        setRestoredChildCount(draft.childCount);
      };
      void restore().catch(() => { /* Keep the visible first page when a saved page is unavailable. */ });
    } catch { /* Browser storage may be disabled. Booking still works without it. */ }
    return () => { active = false; };
  }, [activity.id, sessionsPage]);
  function remember(session: string, page: number, count: number) {
    try {
      if (session) saveBookingIntent(localStorage, activity.id, session, page, count);
      else clearBookingIntent(localStorage, activity.id);
    } catch { /* Storage is optional. */ }
  }
  async function loadSessions(page: number) {
    setLoading(true);
    setError("");
    try {
      const next: Page<Session> = await request(`/activities/${activity.id}/sessions?page=${page}&pageSize=10`);
      setSessionPage(next);
      setSessionId("");
      try { clearBookingIntent(localStorage, activity.id); } catch { /* Storage is optional. */ }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }
  if (!signedIn)
    return (
      <aside id="booking-panel" className="panel booking-form">
        <h2>{locale === "ar" ? "اطلب الحجز كضيف" : "Request to book as a guest"}</h2>
        {demoMode && (
          <p className="notice" role="status">
            {locale === "ar"
              ? "هذا نشاط تجريبي. استخدم بيانات عائلية وهمية فقط. لن يتم تحصيل أي أموال."
              : "This is a demo activity. Use fictional family details only. No money will be collected."}
          </p>
        )}
        {guestBookingId ? (
          <div className="form-stack" role="status">
            <p>{locale === "ar" ? "استلمنا طلبك. سيتحقق المزوّد من التوفر." : "Request received. The provider will check availability."}</p>
            <p>{locale === "ar" ? "رقم الحجز" : "Booking ID"} <strong><bdi>{guestBookingId}</bdi></strong></p>
            <p>{locale === "ar" ? "احتفظ برقم الحجز والبريد الإلكتروني لتتبع طلبك." : "Keep this booking ID and use it with your email to track your request."}</p>
            <Link className="btn" href="/track-booking">{locale === "ar" ? "تتبّع الحجز" : "Track booking"}</Link>
          </div>
        ) : <>
          <p className="record-meta">
            {copy.from} {money(activity.price_fils, locale)} {copy.perChild}
          </p>
          {!sessions.length && <p className="notice">{copy.noSessions}</p>}
          <MutationForm<{ id: string }>
            label={locale === "ar" ? "إرسال طلب الحجز كضيف" : "Send guest booking request"}
            pendingLabel={locale === "ar" ? "جارٍ إرسال الطلب…" : "Sending request…"}
            intent={{ activityId: activity.id, version: activity.version, sessionId, childCount }}
            disabled={loading}
            submitDisabled={!sessionId}
            onSuccess={({ id }) => {
              setGuestBookingId(id);
              try {
                localStorage.setItem(lastGuestBookingKey, id);
                clearBookingIntent(localStorage, activity.id);
              } catch { /* The receipt still displays the ID. */ }
            }}
            submit={(data, key) => request("/guest-bookings", "POST", {
              activityId: activity.id,
              activityVersion: activity.version,
              sessionId,
              contactName: data.get("contactName"),
              contactEmail: data.get("contactEmail"),
              participants: Array.from({ length: childCount }, (_, index) => ({
                firstName: data.get(`name-${index}`),
                birthDate: data.get(`birth-${index}`),
              })),
              policyAccepted: data.get("policyAccepted") === "on",
            }, key)}
          >
            <label>{copy.chooseSession}
              <select value={sessionId} required onChange={(event) => {
                setSessionId(event.target.value);
                remember(event.target.value, sessionPage.page, childCount);
              }}>
                <option value="">{copy.selectDate}</option>
                {sessions.map((session) => <option key={session.id} value={session.id}
                  disabled={session.capacity - session.allocated < 1}>
                  {dateTime(session.starts_at, locale)}
                </option>)}
              </select>
            </label>
            {(sessionPage.pages > 1 || sessionPage.page > 1) && <div className="card-actions">
              <button type="button" className="btn outline small" disabled={loading || sessionPage.page <= 1}
                onClick={() => void loadSessions(sessionPage.page - 1)}>{copy.previousSessions}</button>
              <button type="button" className="btn outline small" disabled={loading || sessionPage.page >= sessionPage.pages}
                onClick={() => void loadSessions(sessionPage.page + 1)}>{copy.moreSessions}</button>
            </div>}

            <label>{copy.childCount}
              <input type="number" min={1} max={10} value={childCount}
                onChange={(event) => {
                  const count = Number(event.target.value);
                  if (!Number.isInteger(count) || count < 1 || count > 10) return;
                  setChildCount(count);
                  remember(sessionId, sessionPage.page, count);
                }} />
            </label>
            <label>{locale === "ar" ? "اسم جهة الاتصال" : "Contact name"}
              <input name="contactName" autoComplete="name" required minLength={2} maxLength={120} />
            </label>
            <label>{locale === "ar" ? "البريد الإلكتروني للتواصل" : "Contact email"}
              <input name="contactEmail" autoComplete="email" type="email" required maxLength={254} dir="ltr" />
            </label>
            {Array.from({ length: childCount }, (_, index) => (
              <fieldset key={index} className="form-fields">
                <legend>{locale === "ar" ? `الطفل ${index + 1}` : `Child ${index + 1}`}</legend>
                <label>{locale === "ar" ? "الاسم الأول" : "First name"}
                  <input name={`name-${index}`} required maxLength={200} />
                </label>
                <label>{locale === "ar" ? "تاريخ الميلاد" : "Date of birth"}
                  <input name={`birth-${index}`} type="date" required />
                </label>
              </fieldset>
            ))}
            <p className="fine-print">{locale === "ar" ? "نستخدم تاريخ الميلاد للتحقق من ملاءمة العمر." : "We use dates of birth to check age eligibility."}</p>
            <p><strong>{money(activity.price_fils * childCount, locale)}</strong> · {locale === "ar" ? "الإجمالي" : "Total"}</p>
            <label className="check-row"><input name="policyAccepted" type="checkbox" required /><span>{copy.acceptPolicy}</span></label>
            {error && <p className="notice error" role="alert">{error}</p>}
          </MutationForm>
          <div className="card-actions">
            <Link href={`/login?next=/activities/${activity.id}`}>
              {locale === "ar" ? "تسجيل الدخول لاستخدام ملفات الأطفال المحفوظة" : "Sign in to use saved child profiles"}
            </Link>
            <Link href="/track-booking">
              {locale === "ar" ? "تتبّع حجز سابق" : "Track an existing booking"}
            </Link>
          </div>
        </>}
      </aside>
    );
  async function childPage(page: number) {
    setLoading(true);
    setError("");
    try {
      setChildren(await request(`/children?page=${page}&pageSize=10`));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }
  return (
    <aside id="booking-panel" className="panel booking-form">
      <h2>{copy.title}</h2>
      {demoMode && (
        <p className="notice" role="status">
          {locale === "ar"
            ? "هذا نشاط تجريبي. استخدم بيانات عائلية وهمية فقط. لن يتم تحصيل أي أموال."
            : "This is a demo activity. Use fictional family details only. No money will be collected."}
        </p>
      )}
      <p className="record-meta">
        {copy.from} {money(activity.price_fils, locale)} {copy.perChild}
      </p>
      <p className="fine-print">
        {copy.providerConfirmation} {copy.platformHoldNote}
      </p>
      {signedIn && !emailVerified && <div className="notice" role="status">
        <p>{locale === "ar"
          ? "يجب تأكيد البريد الإلكتروني قبل إرسال طلب الحجز. راجع رسالة التأكيد في بريدك الوارد."
          : "Confirm your email before sending a booking request. Check your inbox for the confirmation message."}</p>
      </div>}
      {!sessions.length ? (
        <div><p className="notice">{copy.noSessions}</p>
          {sessionPage.page > 1 && <button type="button" className="btn outline" disabled={loading} onClick={() => void loadSessions(1)}>{copy.backToSessions}</button>}
        </div>
      ) : !children?.total ? (
        <>
          <p className="notice">
            {copy.addChildNotice}
          </p>
          <details className="profile-editor" open><summary>{copy.addChild}</summary><ChildEditor locale={locale} /></details>
        </>
      ) : (
        <MutationForm
          label={copy.send}
          disabled={loading || !emailVerified}
          intent={{selected,activityVersion:activity.version,sessionId}}
          successMessage={locale === "ar" ? "تم إرسال الطلب" : "Request sent"}
          pendingLabel={locale === "ar" ? "جارٍ إرسال الطلب…" : "Sending request…"}
          onSuccess={(booking: { id: string }) => {
            try { clearBookingIntent(localStorage, activity.id); } catch { /* Storage is optional. */ }
            router.push(`/parent/bookings/${booking.id}`);
          }}
          submit={(data, key) => {
            if (!selected.length) throw new Error(copy.chooseChildError);
            return request<{ id: string }>(
              "/bookings",
              "POST",
              {
                sessionId: data.get("sessionId"),
                activityVersion: activity.version,
                childIds: selected,
                policyAccepted: data.get("policyAccepted") === "on",
              },
              key,
            );
          }}
        >
          <label>
            {copy.chooseSession}
            <select
              name="sessionId"
              required
              value={sessionId}
              onChange={(e) => { setSessionId(e.target.value); remember(e.target.value, sessionPage.page, childCount); }}
            >
              <option value="" disabled>
                {copy.selectDate}
              </option>
              {sessions.map((s) => (
                <option
                  key={s.id}
                  value={s.id}
                  disabled={s.capacity - s.allocated < 1}
                >
                  {dateTime(s.starts_at, locale)} ·{" "}
                  {s.capacity - s.allocated < 1
                    ? copy.requestsClosed
                    : copy.providerConfirms}
                </option>
              ))}
            </select>
          </label>
          <div className="card-actions">
            {sessionPage.page > 1 && (
              <button
                type="button"
                className="btn outline small"
                disabled={loading}
                onClick={() => {
                  setSessionId("");
                  loadSessions(sessionPage.page - 1);
                }}
              >
                {copy.previousSessions}
              </button>
            )}
            {sessionPage.page < sessionPage.pages && (
              <button
                type="button"
                className="btn outline small"
                disabled={loading}
                onClick={() => {
                  setSessionId("");
                  loadSessions(sessionPage.page + 1);
                }}
              >
                {copy.moreSessions}
              </button>
            )}
          </div>
          <div>
            <h3>{copy.joining}</h3>
            <p className="fine-print">
              {selected.length} {copy.selected} · {copy.selectionLimit}
            </p>
            {restoredChildCount !== null && restoredChildCount !== selected.length && (
              <p className="notice" role="status">
                {locale === "ar"
                  ? `اخترت ${restoredChildCount} أطفال قبل تسجيل الدخول. المحدد الآن ${selected.length}. راجع العدد قبل إرسال الطلب.`
                  : `You planned for ${restoredChildCount} ${restoredChildCount === 1 ? "child" : "children"} before sign-in. ${selected.length} selected now. Check the count before sending.`}
              </p>
            )}
            <div className="check-list">
              {children.items.map((child) => (
                <label className="check-row" key={child.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(child.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, child.id]
                          : selected.filter((id) => id !== child.id),
                      )
                    }
                    disabled={
                      !selected.includes(child.id) && selected.length >= 10
                    }
                  />
                  <span>{child.first_name}</span>
                </label>
              ))}
            </div>
            <div className="card-actions">
              {children.page > 1 && (
                <button
                  type="button"
                  className="btn outline small"
                  disabled={loading}
                  onClick={() => childPage(children.page - 1)}
                >
                  {copy.previousChildren}
                </button>
              )}
              {children.page < children.pages && (
                <button
                  type="button"
                  className="btn outline small"
                  disabled={loading}
                  onClick={() => childPage(children.page + 1)}
                >
                  {copy.moreChildren}
                </button>
              )}
            </div>
            {error && (
              <p className="notice error" role="alert">
                {error}
              </p>
            )}
          </div>
          <div className="request-estimate" aria-live="polite">
            <span>{copy.estimatedTotal}</span>
            <strong>{money(activity.price_fils * selected.length, locale)}</strong>
            <small>{selected.length} × {money(activity.price_fils, locale)} {copy.perChild}</small>
            {sessionId && (
              <small>
                {dateTime(
                  sessions.find((s) => s.id === sessionId)?.starts_at ?? sessions[0]?.starts_at ?? "",
                  locale,
                )}
              </small>
            )}
            {selected.length > 0 && (
              <small>
                {children.items
                  .filter((c) => selected.includes(c.id))
                  .map((c) => c.first_name)
                  .join(", ")}
              </small>
            )}
          </div>
          <p className="fine-print">
            {copy.noReservation}
          </p>
          <details>
            <summary>{copy.cancellationPolicy}</summary>
            <p className="details-policy">{activity.policy}</p>
          </details>
          <label className="check-row">
            <input type="checkbox" name="policyAccepted" required />
            <span>{copy.acceptPolicy}</span>
          </label>
          <div className="card-actions">
            <button
              type="button"
              className="btn outline small"
              disabled={!sessionId}
              onClick={() => {
                const session = sessions.find((s) => s.id === sessionId);
                if (!session) return;
                const result = addBasketItem(localStorage, {
                  activityId: activity.id,
                  title: activity.title,
                  area: activity.area,
                  activityVersion: activity.version,
                  sessionId: session.id,
                  startsAt: session.starts_at,
                  priceFils: activity.price_fils,
                  policy: activity.policy,
                });
                setBasketNote(
                  result.status === "added"
                    ? locale === "ar" ? "تمت إضافة الموعد إلى السلة." : "Added to request basket."
                    : result.status === "exists"
                      ? locale === "ar" ? "هذا الموعد موجود في السلة بالفعل." : "This session is already in your basket."
                      : locale === "ar" ? "السلة ممتلئة (الحد الأقصى 10 مواعيد)." : "Basket is full (max 10 sessions).",
                );
              }}
            >
              {locale === "ar" ? "أضف إلى السلة" : "Add to basket"}
            </button>
            {basketNote && (
              <Link className="text-link" href="/parent/basket">
                {basketNote} {locale === "ar" ? "← فتح السلة" : "Open basket →"}
              </Link>
            )}
          </div>
        </MutationForm>
      )}
    </aside>
  );
}
export function AccountDeletionForm({ locale = "en" }: { locale?: Locale }) {
  const ar = locale === "ar";
  return (
    <MutationForm<{ id: string; status: string }>
      label={ar ? "إرسال طلب حذف الحساب" : "Submit deletion request"}
      pendingLabel={ar ? "جارٍ الإرسال…" : "Submitting…"}
      successMessage={
        ar
          ? "تم تسجيل طلب حذف الحساب لدى فريق الخصوصية والدعم للمراجعة. لا يُعد الحساب محذوفاً فور الإرسال."
          : "Deletion request logged with our privacy and support team for review. Your account is not erased immediately on submission."
      }
      submit={() => request("/me/deletion-request", "POST", {})}
    >
      <label className="check-row">
        <input type="checkbox" name="confirmDeletion" required />
        <span>
          {ar
            ? "أفهم أن فريق الدعم سيراجع طلب حذف حسابي وبياناتي الشخصية، وقد تُحتفظ سجلات الحجوزات أو المالية فقط إذا اقتضت المتطلبات القانونية."
            : "I understand support will review this request to delete my account and personal profile data. Finance or audit records may be retained only where legally required."}
        </span>
      </label>
    </MutationForm>
  );
}

export function BookingActions({
  booking,
  mode,
  actor,
  availableChildren = [],
  availableSessions = [],
  currentActivity = null,
  finance = false,
  stripeTest = false,
  locale = "en",
  copy,
}: {
  booking: Booking;
  mode: "parent" | "partner" | "admin";
  actor: Identity;
  availableChildren?: Child[];
  availableSessions?: Session[];
  currentActivity?: Activity | null;
  finance?: boolean;
  stripeTest?: boolean;
  locale?: Locale;
  copy?: ParentCopy["booking"];
}) {
  const active = !["CANCELLED", "EXPIRED", "DECLINED"].includes(booking.state);
  const controls = bookingControls(actor,mode);
  const provider = controls.respond;
  const [selectedOfferChildren, setSelectedOfferChildren] = useState<string[]>(
    () => booking.offer?.childIds ?? [],
  );
  const currentChildIds = booking.snapshot.children
    .map((child) => child.id)
    .filter((id): id is string => Boolean(id));
  const [selectedEditChildren, setSelectedEditChildren] = useState<string[]>(currentChildIds);
  const offeredChildIds = booking.offer?.childIds ?? [];
  const offerAcceptAmount =
    offeredChildIds.length && booking.offer?.allocations && selectedOfferChildren.length
      ? selectedOfferChildren.reduce(
          (sum, id) => sum + (booking.offer?.allocations?.[id] ?? 0),
          0,
        )
      : (booking.offer?.amountFils ?? booking.amount_fils);
  const submit = (action: string) => (data: FormData, key: string) => {
    const formChildIds = data.getAll("childIds").map(String).filter(Boolean);
    if ((action === "offer" || action === "edit-request") && !formChildIds.length)
      throw new Error(locale === "ar" ? "اختر طفلاً واحداً على الأقل." : "Select at least one child.");
    return request(
      `/bookings/${booking.id}/actions`,
      "POST",
      {
        action,
        version: booking.version,
        reason: data.get("reason") || undefined,
        reference: data.get("reference") || undefined,
        ...(action === "offer"
          ? {
              amountFils: Math.round(Number(data.get("amount")) * 100),
              sessionId: data.get("sessionId") || undefined,
              ...(currentChildIds.length ? { childIds: formChildIds } : {}),
            }
          : {}),
        ...(action === "edit-request" ? {
          childIds: formChildIds,
          listingVersion: currentActivity?.version,
          unitPriceFils: currentActivity?.price_fils,
          agreedPolicy: currentActivity?.policy,
          policyAccepted: data.get("policyAccepted") === "on",
        } : {}),
        ...(action === "accept-offer" && offeredChildIds.length
          ? { childIds: selectedOfferChildren }
          : {}),
      },
      key,
    );
  };
  return (
    <div className="stack section-gap">
      {mode === "parent" && booking.state === "REQUESTED" && availableChildren.length > 0 && (
        <details>
          <summary>{locale === "ar" ? "تعديل الأطفال في الطلب" : "Edit children in this request"}</summary>
          {!currentActivity ? <p className="notice error" role="alert">
            {locale === "ar" ? "لا تتوفر الشروط الحالية. حاول مجدداً لاحقاً." : "Current activity terms are unavailable. Please try again later."}
          </p> :
          <MutationForm
            label={locale === "ar" ? "حفظ المشاركين" : "Save participants"}
            submit={submit("edit-request")}
            successMessage={locale === "ar" ? "تم تحديث الطلب دون تغيير الموعد النهائي" : "Request updated. The provider response deadline is unchanged."}
          >
            <fieldset className="stack">
              <legend>{locale === "ar" ? "اختر طفلاً واحداً على الأقل" : "Select at least one child"}</legend>
              {availableChildren.map((child) => (
                <label className="inline-check" key={child.id}>
                  <input
                    type="checkbox"
                    name="childIds"
                    value={child.id}
                    checked={selectedEditChildren.includes(child.id)}
                    onChange={(event) => setSelectedEditChildren((before) => event.target.checked
                      ? [...before, child.id]
                      : before.filter((id) => id !== child.id))}
                  />
                  <span>{child.first_name}</span>
                </label>
              ))}
            </fieldset>
            <div className="request-estimate" aria-live="polite">
              <span>{locale === "ar" ? "الإجمالي الجديد" : "New request total"}</span>
              <strong>{money(currentActivity.price_fils * selectedEditChildren.length, locale)}</strong>
              <small>{selectedEditChildren.length} × {money(currentActivity.price_fils, locale)}</small>
            </div>
            {(booking.snapshot.unitPriceFils !== currentActivity.price_fils || booking.snapshot.policy !== currentActivity.policy) &&
              <p className="notice" role="status">{locale === "ar"
                ? "تغير السعر أو الشروط منذ طلبك الأصلي. راجع الإجمالي والشروط الحالية قبل الموافقة."
                : "The price or terms changed since your original request. Review the new total and current terms before agreeing."}</p>}
            <details className="policy-disclosure" open={booking.snapshot.policy !== currentActivity.policy ? true : undefined}>
              <summary>{locale === "ar" ? "الشروط الحالية" : "Current activity terms"}</summary>
              <p className="details-policy">{currentActivity.policy}</p>
            </details>
            <label className="check-row">
              <input type="checkbox" name="policyAccepted" required />
              <span>{locale === "ar" ? "أوافق على الإجمالي الجديد والشروط الحالية" : "I agree to the new total and current terms"}</span>
            </label>
            <p className="fine-print">
              {locale === "ar"
                ? "سنراجع الأهلية والسعة من جديد. لن يتم تمديد مهلة رد المزوّد."
                : "Eligibility and availability are checked again. The provider response deadline will not be extended."}
            </p>
          </MutationForm>}
        </details>
      )}
      {provider && booking.state === "REQUESTED" && (
        <MutationForm label="Accept request" submit={submit("accept")}>
          {controls.override && <label>Override reason<textarea name="reason" required maxLength={2000} /></label>}
          <p className="fine-print">
            Accepting holds places until the payment deadline. The booking
            remains unconfirmed.
          </p>
        </MutationForm>
      )}
      {provider && ["REQUESTED", "OFFER_PENDING"].includes(booking.state) && (
        <>
          <details>
            <summary>
              {booking.state === "OFFER_PENDING"
                ? "Replace current offer"
                : "Propose a different total"}
            </summary>
            <MutationForm label="Send offer" submit={submit("offer")}>
              <label>
                Offered session
                <select name="sessionId" defaultValue={booking.offer?.sessionId ?? booking.session_id} required>
                  {availableSessions.map((session) => (
                    <option key={session.id} value={session.id} disabled={session.capacity - session.allocated < 1 && session.id !== booking.offer?.sessionId}>
                      {dateTime(session.starts_at, locale)} · {session.capacity - session.allocated} places currently unallocated
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="stack">
                <legend>Children included in this offer</legend>
                {booking.snapshot.children.map((child, index) => child.id ? (
                  <label className="inline-check" key={child.id}>
                    <input
                      type="checkbox"
                      name="childIds"
                      value={child.id}
                      defaultChecked={(booking.offer?.childIds ?? currentChildIds).includes(child.id)}
                    />
                    <span>{child.firstName || `Participant ${index + 1}`}
                      {child.age !== undefined && child.age !== null ? ` · Age ${child.age} at session` : ""}
                      {child.eligible !== undefined ? ` · ${child.eligible ? "Eligible" : "Not eligible"}` : ""}
                    </span>
                  </label>
                ) : null)}
              </fieldset>
              <label>
                Total for offered children (AED)
                <input
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={1000000}
                  required
                />
              </label>
              <label>
                Offer note
                <textarea
                  name="reason"
                  minLength={1}
                  maxLength={2000}
                  required
                />
              </label>
            </MutationForm>
          </details>
          <details>
            <summary>Decline request</summary>
            <MutationForm label="Decline request" submit={submit("decline")}>
              <label>
                Reason
                <textarea name="reason" required maxLength={2000} />
              </label>
            </MutationForm>
          </details>
        </>
      )}
      {mode === "parent" && booking.state === "OFFER_PENDING" && (
        <div className="stack">
          {offeredChildIds.length > 1 && (
            <fieldset className="stack">
              <legend>{locale === "ar" ? "الأطفال المشمولون في العرض" : "Children to include"}</legend>
              {booking.snapshot.children
                .filter((c) => c.id && offeredChildIds.includes(c.id))
                .map((c) => {
                  const cid = c.id!;
                  const checked = selectedOfferChildren.includes(cid);
                  return (
                    <label key={cid} className="inline-check">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedOfferChildren((prev) =>
                            checked
                              ? prev.length > 1
                                ? prev.filter((x) => x !== cid)
                                : prev
                              : [...prev, cid],
                          )
                        }
                      />
                      <span>
                        {c.firstName}
                        {booking.offer?.allocations?.[cid] !== undefined
                          ? ` · ${money(booking.offer.allocations[cid], locale)}`
                          : ""}
                      </span>
                    </label>
                  );
                })}
            </fieldset>
          )}
          <MutationForm
            label={`${copy?.acceptOffer ?? "Accept offer"} · ${money(offerAcceptAmount, locale)}`}
            submit={submit("accept-offer")}
          >
            <p className="fine-print">
              {copy?.acceptOfferNote ?? "Accept the revised total and proceed to the payment stage."}
            </p>
          </MutationForm>
          <details>
            <summary>{locale === "ar" ? "رفض العرض" : "Decline offer"}</summary>
            <MutationForm
              label={locale === "ar" ? "تأكيد رفض العرض" : "Decline offer"}
              submit={submit("reject-offer")}
            >
              <label>
                {locale === "ar" ? "السبب (اختياري)" : "Reason (optional)"}
                <textarea name="reason" maxLength={2000} />
              </label>
            </MutationForm>
          </details>
        </div>
      )}
      {booking.state === "PAYMENT_DUE" && !stripeTest && (
        <p className="notice">
          {finance
            ? copy?.paymentDueNotice ?? "Payment is due by the deadline shown above."
            : copy?.paymentDisabledNotice ?? "Payment collection is not enabled during development. No money should be transferred."}
        </p>
      )}
      {mode === "parent" && finance && booking.state === "PAYMENT_DUE" && (
        <MutationForm label={copy?.submitReference ?? "Submit reference"} submit={submit("proof")}>
          <label>
            {copy?.paymentReference ?? "Payment reference"}
            <input name="reference" minLength={3} maxLength={200} required />
          </label>
        </MutationForm>
      )}
      {controls.verify && finance && booking.state === "PAYMENT_CHECKING" && (controls.steppedUp ? (
        <MutationForm label="Verify payment" submit={submit("verify")}>
          <p className="fine-print">
            Only verify after checking the payment against the agreed collection
            process.
          </p>
        </MutationForm>
      ) : <StepUpNotice next={`/admin/bookings/${booking.id}`} locale={locale} />)}
      {active &&
        (provider ||
          (mode === "parent" && !["CONFIRMED", "PAYMENT_CHECKING"].includes(booking.state))) && (
          <details>
            <summary>{copy?.cancelThisRequest ?? "Cancel this request"}</summary>
            <MutationForm label={copy?.cancelRequest ?? "Cancel request"} submit={submit("cancel")}>
              <label>
                {copy?.cancellationReason ?? "Cancellation reason"}
                <textarea
                  name="reason"
                  minLength={1}
                  maxLength={2000}
                  required
                />
              </label>
            </MutationForm>
          </details>
        )}
    </div>
  );
}

export function StripeTestPayment({bookingId,enabled}:{bookingId:string;enabled:boolean}) {
  const router=useRouter();
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const busy=useRef(false);
  async function reconcile() {
    if(busy.current) return;
    busy.current=true;
    setPending(true);
    setError("");
    try {
      const result=await request<{state:string}>(`/bookings/${bookingId}/stripe-test/reconcile`,"POST",{});
      setMessage(result.state === "CONFIRMED"
        ? "Your test payment was verified and this staging booking is confirmed."
        : "Stripe has not verified payment yet. Your places are not confirmed.");
      if(result.state === "CONFIRMED") router.refresh();
    } catch(e) { setError(errorMessage(e)); }
    finally { busy.current=false; setPending(false); }
  }
  useEffect(() => {
    if(!enabled || !new URLSearchParams(window.location.search).has("stripe_session_id")) return;
    const url=new URL(window.location.href);
    url.searchParams.delete("stripe_session_id");
    window.history.replaceState(null,"",url.pathname+url.search+url.hash);
    queueMicrotask(() => { void reconcile(); });
  // A return URL is only a prompt to ask the server to retrieve the session.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[bookingId,enabled]);
  if(!enabled) return null;
  return <div className="stack section-gap">
    <p className="notice">Stripe test mode only. Use a Stripe test card; no real money is collected. Your place is confirmed only after server verification.</p>
    <button className="btn" type="button" disabled={pending} onClick={async()=>{
      if(busy.current) return;
      busy.current=true; setPending(true); setError("");
      try {
        const result=await request<{url:string}>(`/bookings/${bookingId}/stripe-test/checkout`,"POST",{});
        const target=new URL(result.url);
        if(target.protocol!=="https:" || target.hostname!=="checkout.stripe.com") throw new Error("Unsafe Checkout destination.");
        window.location.assign(target.href);
      } catch(e) { setError(errorMessage(e)); busy.current=false; setPending(false); }
    }}>{pending ? "Checking…" : "Continue to Stripe test checkout"}</button>
    <button className="btn outline" type="button" disabled={pending} onClick={()=>void reconcile()}>
      Check test payment status
    </button>
    {message && <p className="notice" role="status">{message}</p>}
    {error && <p className="notice error" role="alert">{error}</p>}
  </div>;
}
const PARTNER_CATEGORIES = [
  "Sports",
  "Arts",
  "STEM",
  "Music",
  "Swimming",
  "Languages",
  "Dance",
  "Camps",
];

export function ProviderApplication({
  plans = [],
  locale = "en",
}: {
  plans?: SubscriptionPlan[];
  locale?: Locale;
}) {
  const ar = locale === "ar";
  const [selectedPlanId, setSelectedPlanId] = useState<string>(plans[0]?.id ?? "");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId) ?? null;

  return (
    <MutationForm
      label={ar ? "إرسال طلب الشراكة" : "Submit partner application"}
      reset
      pendingLabel={ar ? "جارٍ الإرسال…" : "Submitting…"}
      successMessage={
        ar
          ? "تم استلام طلبك وهو قيد مراجعة فريق المنصة. تبقى أدوات المزوّد مقفلة حتى الموافقة."
          : "Application received and pending review. Operational partner tools unlock after admin approval."
      }
      onSuccess={() => {
        setSelectedCategories([]);
        setSelectedPlanId(plans[0]?.id ?? "");
      }}
      submit={(data, key) => {
        if (plans.length > 0 && !selectedPlan) {
          throw new Error(
            ar
              ? "يرجى اختيار إحدى الباقات المنشورة قبل الإرسال."
              : "Please select one of the published partner packages before submitting.",
          );
        }
        const websiteUrl = String(data.get("websiteUrl") ?? "").trim();
        const address = String(data.get("address") ?? "").trim();
        return request(
          "/providers",
          "POST",
          {
            name: String(data.get("name") ?? "").trim(),
            legalName: String(data.get("legalName") ?? "").trim() || undefined,
            tradeLicenseNumber: String(data.get("tradeLicenseNumber") ?? "").trim() || undefined,
            contactName: String(data.get("contactName") ?? "").trim() || undefined,
            businessEmail: String(data.get("businessEmail") ?? "").trim() || undefined,
            businessPhone: String(data.get("businessPhone") ?? "").trim() || undefined,
            area: String(data.get("area") ?? "").trim() || undefined,
            ...(address ? { address } : {}),
            ...(websiteUrl ? { websiteUrl } : {}),
            categories: selectedCategories,
            description: String(data.get("description") ?? "").trim(),
            ...(selectedPlan
              ? {
                  selectedPlanId: selectedPlan.id,
                  selectedPlanVersion: selectedPlan.version,
                }
              : {}),
            termsAccepted: data.get("termsAccepted") === "on",
          },
          key,
        );
      }}
    >
      <fieldset className="stack">
        <legend>{ar ? "1. بيانات النشاط التجاري" : "1. Business registration details"}</legend>
        <div className="field-row">
          <label>
            {ar ? "الاسم التجاري / اسم المؤسسة" : "Organization / trading name"}
            <input name="name" required maxLength={200} />
          </label>
          <label>
            {ar ? "الاسم القانوني" : "Legal entity name"}
            <input name="legalName" required maxLength={200} />
          </label>
        </div>
        <div className="field-row">
          <label>
            {ar ? "رقم الرخصة التجارية" : "Trade license number"}
            <input name="tradeLicenseNumber" required minLength={2} maxLength={100} />
          </label>
          <label>
            {ar ? "اسم جهة الاتصال الرئيسية" : "Primary contact name"}
            <input name="contactName" required minLength={2} maxLength={120} />
          </label>
        </div>
        <div className="field-row">
          <label>
            {ar ? "البريد الإلكتروني للعمل" : "Business email"}
            <input name="businessEmail" type="email" required maxLength={254} />
          </label>
          <label>
            {ar ? "رقم هاتف العمل" : "Business phone"}
            <input name="businessPhone" type="tel" required minLength={6} maxLength={40} placeholder="+971 50 000 0000" />
          </label>
        </div>
        <div className="field-row">
          <label>
            {ar ? "المنطقة في دبي" : "Dubai area"}
            <input name="area" required minLength={2} maxLength={120} placeholder={ar ? "مثال: دبي مارينا" : "e.g. Dubai Marina"} />
          </label>
          <label>
            {ar ? "الموقع الإلكتروني (اختياري)" : "Website (optional)"}
            <input name="websiteUrl" type="url" maxLength={300} placeholder="https://" />
          </label>
        </div>
        <label>
          {ar ? "العنوان الكامل (اختياري)" : "Venue or office address (optional)"}
          <input name="address" maxLength={400} />
        </label>
        <fieldset className="stack">
          <legend>{ar ? "فئات الأنشطة (اختياري)" : "Activity categories (optional)"}</legend>
          <div className="chip-row">
            {PARTNER_CATEGORIES.map((category) => {
              const checked = selectedCategories.includes(category);
              return (
                <label className="inline-check" key={category}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) =>
                      setSelectedCategories((prev) =>
                        event.target.checked
                          ? [...prev, category]
                          : prev.filter((item) => item !== category),
                      )
                    }
                  />
                  <span>{category}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <label>
          {ar ? "نبذة عن مؤسستك وأنشطتك" : "About your organization"}
          <textarea
            name="description"
            minLength={10}
            maxLength={4000}
            required
            placeholder={
              ar
                ? "اذكر الفئات العمرية، المؤهلات، وإجراءات السلامة الأساسية."
                : "Describe the programmes you offer, age groups, and safety approach."
            }
          />
        </label>
      </fieldset>

      <fieldset className="stack section-gap">
        <legend>{ar ? "2. اختر باقة الشراكة السنوية" : "2. Choose a published annual package"}</legend>
        {plans.length === 0 ? (
          <p className="notice" role="status">
            {ar
              ? "لا توجد باقات منشورة حالياً. يمكنك إرسال بيانات مؤسستك وسيتواصل معك فريقنا لتأكيد الباقة قبل إصدار الفاتورة."
              : "No partner packages are currently published. You may submit your business details now; the platform team will confirm package options and pricing before invoicing."}
          </p>
        ) : (
          <div className="card-grid">
            {plans.map((plan) => {
              const checked = selectedPlanId === plan.id;
              return (
                <label
                  key={plan.id}
                  className="record-card"
                  style={{
                    cursor: "pointer",
                    outline: checked ? "2px solid var(--brand-teal, #0e7c7b)" : undefined,
                  }}
                >
                  <div className="section-heading">
                    <span className="inline-check">
                      <input
                        type="radio"
                        name="selectedPlanId"
                        value={plan.id}
                        checked={checked}
                        required
                        onChange={() => setSelectedPlanId(plan.id)}
                      />
                      <strong>{plan.name}</strong>
                    </span>
                    <span className="badge aqua">
                      {plan.code} · v{plan.version}
                    </span>
                  </div>
                  <p className="record-meta">
                    <strong>{money(plan.total_fils, locale)}</strong>{" "}
                    {ar ? "/ سنوياً شامل الضريبة" : "/ year incl. tax"}
                  </p>
                  <p className="fine-print">
                    {ar
                      ? `السعر الأساسي: ${money(plan.annual_price_fils, locale)} · الضريبة (${(plan.tax_bps / 100).toFixed(2)}%): ${money(plan.tax_fils, locale)}`
                      : `Base: ${money(plan.annual_price_fils, locale)} · Tax (${(plan.tax_bps / 100).toFixed(2)}%): ${money(plan.tax_fils, locale)}`}
                  </p>
                  <p className="fine-print">
                    {ar
                      ? `مدة العقد: ${plan.term_months} شهراً · الخانات الترويجية المتزامنة: ${plan.promotion_slots}`
                      : `${plan.term_months}-month term · ${plan.promotion_slots} concurrent promoted ${plan.promotion_slots === 1 ? "listing slot" : "listing slots"}`}
                  </p>
                  <p className="fine-print">
                    {ar
                      ? "يشمل إدارة الأنشطة، طلبات الحجز، وإدارة الفريق والفروع بعد الموافقة."
                      : "Includes listings, booking requests, and branch/team tools once approved."}
                  </p>
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      <div className="stack section-gap">
        {selectedPlan && (
          <div className="request-estimate" aria-live="polite">
            <span>{ar ? "ملخص الباقة المختارة" : "Selected package snapshot"}</span>
            <strong>
              {selectedPlan.name} (v{selectedPlan.version}) · {money(selectedPlan.total_fils, locale)}
            </strong>
            <small>
              {ar
                ? `المدة: ${selectedPlan.term_months} شهراً · الضريبة ${(selectedPlan.tax_bps / 100).toFixed(2)}% · ${selectedPlan.promotion_slots} خانات ترويجية`
                : `${selectedPlan.term_months} months · ${(selectedPlan.tax_bps / 100).toFixed(2)}% tax · ${selectedPlan.promotion_slots} promoted slots`}
            </small>
          </div>
        )}
        <label className="check-row">
          <input name="termsAccepted" type="checkbox" required />
          <span>
            {ar
              ? "أؤكد صحة بيانات المؤسسة وأفهم أن أدوات الشريك تفتح بعد موافقة الإدارة، وتُفعّل مزايا الباقة المدفوعة بعد التحقق من سداد الفاتورة."
              : "I confirm these business details are accurate and understand that operational partner tools unlock after admin approval, while paid package entitlements activate only after invoice payment verification."}
          </span>
        </label>
        <p className="fine-print">
          {ar
            ? "يُراجع فريق المنصة كل طلب قبل تفعيل أي صلاحيات. إرسال الطلب لا يعني تحصيل أي مبالغ."
            : "No payment is charged when submitting this application. The selected package price and version are saved as a snapshot for admin review."}
        </p>
      </div>
    </MutationForm>
  );
}
export function ProviderReview({ provider }: { provider: Provider }) {
  return (
    <MutationForm
      label="Save review decision"
      submit={(data) =>
        request(`/providers/${provider.id}/review`, "POST", {
          status: data.get("status"),
          reason: data.get("reason") || undefined,
        })
      }
    >
      <label>
        Decision
        <select name="status" defaultValue="approved">
          <option value="approved">Approve</option>
          <option value="rejected">Reject</option>
          <option value="suspended">Suspend</option>
        </select>
      </label>
      <label>
        Review reason
        <textarea
          name="reason"
          maxLength={2000}
          placeholder="Required when rejecting or suspending"
        />
      </label>
    </MutationForm>
  );
}
export function Publication({ activity }: { activity: Activity }) {
  return (
    <MutationForm
      label={activity.published ? "Unpublish activity" : "Publish activity"}
      submit={() =>
        request(`/activities/${activity.id}/publication`, "PUT", {
          published: !activity.published,
        })
      }
    >
      <p className="fine-print">
        {activity.published
          ? "Remove this activity from public discovery. Existing bookings remain."
          : "Publish only after checking the activity, policy and provider."}
      </p>
    </MutationForm>
  );
}
export function CorrectionForm({ activity }: { activity: Activity }) {
  return (
    <MutationForm
      label="Submit correction"
      reset
      submit={(data) =>
        request(`/activities/${activity.id}/corrections`, "POST", {
          message: data.get("message"),
        })
      }
    >
      <label>
        Requested correction
        <textarea name="message" minLength={10} maxLength={4000} required />
      </label>
    </MutationForm>
  );
}
export function ActivityForm({
  providers,
  admin = false,
  locale = "en",
}: {
  providers: Page<Provider>;
  admin?: boolean;
  locale?: Locale;
}) {
  const router = useRouter();
  const copy = activityFormCopy[locale];
  const [page, setPage] = useState(providers),
    [orgError, setOrgError] = useState(""),
    [loadingOrgs, setLoadingOrgs] = useState(false),
    [branches, setBranches] = useState<Branch[]>([]),
    [branchLoading, setBranchLoading] = useState(false),
    [branchError, setBranchError] = useState(""),
    [values, setValues] = useState<ActivityFormValues>(EMPTY_ACTIVITY_VALUES),
    [fieldErrors, setFieldErrors] = useState<Partial<Record<ActivityFieldKey, string>>>({}),
    [submitError, setSubmitError] = useState<{
      kind: "validation" | "auth" | "access" | "conflict" | "service";
      message: string;
      retryable: boolean;
    } | null>(null),
    [reviewing, setReviewing] = useState(false),
    [pending, setPending] = useState(false),
    [created, setCreated] = useState<{ id: string; published: boolean } | null>(null);
  const sequence = useRef(0);
  const branchSeq = useRef(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const retryRef = useRef<{ fingerprint: string; key: string } | null>(null);
  const sending = useRef(false);

  const focusSummary = useCallback(() => {
    requestAnimationFrame(() => summaryRef.current?.focus());
  }, []);

  async function loadProviders(pageNumber: number) {
    const ticket = ++sequence.current;
    setLoadingOrgs(true);
    try {
      const next = await request<Page<Provider>>(
        `/providers?status=approved&page=${pageNumber}&pageSize=20`,
      );
      if (ticket !== sequence.current) return;
      setPage(next);
      setValues((v) => ({ ...v, providerId: "", branchId: "" }));
      setBranches([]);
      setOrgError("");
    } catch (e) {
      if (ticket === sequence.current) setOrgError(errorMessage(e));
    } finally {
      if (ticket === sequence.current) setLoadingOrgs(false);
    }
  }

  async function selectProvider(providerId: string) {
    setValues((v) => ({ ...v, providerId, branchId: "" }));
    setFieldErrors((f) => ({ ...f, providerId: undefined, branchId: undefined }));
    setBranches([]);
    setBranchError("");
    if (!providerId) return;
    const ticket = ++branchSeq.current;
    setBranchLoading(true);
    try {
      const res = await request<Page<Branch>>(
        `/providers/${providerId}/branches?eligible=listing&pageSize=50`,
      );
      if (ticket !== branchSeq.current) return;
      setBranches(res.items);
      if (res.items.length === 1) {
        setValues((v) => ({ ...v, providerId, branchId: res.items[0].id }));
      } else if (res.items.length === 0) {
        setBranchError(copy.branchNone);
      }
    } catch (e) {
      if (ticket === branchSeq.current) setBranchError(errorMessage(e));
    } finally {
      if (ticket === branchSeq.current) setBranchLoading(false);
    }
  }

  function updateField<K extends keyof ActivityFormValues>(key: K, value: ActivityFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    if (key !== "published") {
      const fieldKey: ActivityFieldKey = key;
      setFieldErrors((f) => (f[fieldKey] ? { ...f, [fieldKey]: undefined } : f));
    }
    setSubmitError(null);
  }

  function handleReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const check = validateActivityDraft(values, {
      locale,
      requireBranch: branches.length > 0,
      admin,
    });
    if (!check.ok) {
      setFieldErrors(check.fieldErrors);
      setSubmitError(null);
      focusSummary();
      return;
    }
    if (values.providerId && !branchLoading && branches.length === 0 && branchError) {
      setFieldErrors({ branchId: branchError });
      focusSummary();
      return;
    }
    setFieldErrors({});
    setSubmitError(null);
    setReviewing(true);
  }

  async function submitListing() {
    if (sending.current) return;
    const check = validateActivityDraft(values, {
      locale,
      requireBranch: branches.length > 0,
      admin,
    });
    if (!check.ok) {
      setReviewing(false);
      setFieldErrors(check.fieldErrors);
      focusSummary();
      return;
    }
    sending.current = true;
    const fingerprint = JSON.stringify(check.payload);
    if (retryRef.current?.fingerprint !== fingerprint) {
      retryRef.current = { fingerprint, key: crypto.randomUUID() };
    }
    setPending(true);
    setSubmitError(null);
    try {
      const res = await request<{ id: string; sessionId: string }>(
        "/activities",
        "POST",
        check.payload,
        retryRef.current.key,
      );
      retryRef.current = null;
      setCreated({ id: res.id, published: check.payload.published });
      setReviewing(false);
      setValues(EMPTY_ACTIVITY_VALUES);
      setBranches([]);
      setFieldErrors({});
      router.refresh();
    } catch (e) {
      const classified = classifyActivitySubmitError(e, locale);
      if (e instanceof RequestError && e.status < 500 && ![408, 429].includes(e.status)) {
        retryRef.current = null;
      }
      if (Object.keys(classified.fieldErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...classified.fieldErrors }));
        setReviewing(false);
      }
      setSubmitError({
        kind: classified.kind,
        message: classified.message,
        retryable: classified.retryable,
      });
      focusSummary();
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  const errorEntries = Object.entries(fieldErrors).filter(([, msg]) => Boolean(msg)) as [
    ActivityFieldKey,
    string,
  ][];
  const selectedProvider = page.items.find((p) => p.id === values.providerId);
  const selectedBranch = branches.find((b) => b.id === values.branchId);
  const priceNum = Number(values.price);
  const priceFilsPreview = Number.isFinite(priceNum) ? Math.round(priceNum * 100) : 0;

  if (created) {
    return (
      <div className="stack" role="status" aria-live="polite">
        <p className="notice success">
          {created.published
            ? copy.successAdminPublished
            : admin
              ? copy.successAdminDraft
              : copy.successPartner}
        </p>
        <div className="card-actions">
          <a className="btn" href={`#listing-${created.id}`}>
            {copy.viewListing}
          </a>
          <button
            type="button"
            className="btn outline"
            onClick={() => setCreated(null)}
          >
            {copy.createAnother}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack" dir={locale === "ar" ? "rtl" : "ltr"}>
      {(errorEntries.length > 0 || submitError) && (
        <div
          ref={summaryRef}
          className="notice error stack"
          role="alert"
          tabIndex={-1}
        >
          {submitError && <p>{submitError.message}</p>}
          {errorEntries.length > 0 && (
            <>
              <strong>{copy.summaryTitle}</strong>
              <ul>
                {errorEntries.map(([field, msg]) => (
                  <li key={field}>
                    <a href={`#activity-field-${field}`}>{msg}</a>
                  </li>
                ))}
              </ul>
            </>
          )}
          {submitError?.kind === "auth" && (
            <div>
              <Link className="btn small" href="/login?next=/partner/programs">
                Sign in
              </Link>
            </div>
          )}
          {submitError?.retryable && (
            <div>
              <button
                type="button"
                className="btn small"
                disabled={pending}
                onClick={submitListing}
              >
                {pending ? copy.submitting : copy.retryButton}
              </button>
            </div>
          )}
        </div>
      )}

      {reviewing ? (
        <div className="panel stack" aria-busy={pending}>
          <h3>{copy.reviewHeading}</h3>
          <p className="record-meta">{copy.reviewNote}</p>
          <dl className="stack">
            <div>
              <dt>{copy.providerLabel}</dt>
              <dd>
                {selectedProvider?.name ?? values.providerId}
                {selectedBranch ? ` · ${selectedBranch.name}` : ""}
              </dd>
            </div>
            <div>
              <dt>{copy.titleLabel}</dt>
              <dd>{values.title.trim()}</dd>
            </div>
            <div>
              <dt>{copy.categoryLabel} / {copy.areaLabel}</dt>
              <dd>
                {values.category} · {values.area.trim()}
              </dd>
            </div>
            <div>
              <dt>{copy.minAgeLabel} – {copy.maxAgeLabel}</dt>
              <dd>
                {values.minAge}–{values.maxAge}
              </dd>
            </div>
            <div>
              <dt>{copy.priceLabel} / {copy.capacityLabel}</dt>
              <dd>
                {money(priceFilsPreview)} · {values.capacity}
              </dd>
            </div>
            <div>
              <dt>{copy.startsAtLabel}</dt>
              <dd>{formatDubaiInputPreview(values.startsAt, locale)}</dd>
            </div>
            <div>
              <dt>{copy.cutoffAtLabel}</dt>
              <dd>{formatDubaiInputPreview(values.cutoffAt, locale)}</dd>
            </div>
            <div>
              <dt>{copy.policyLabel}</dt>
              <dd>{values.policy.trim()}</dd>
            </div>
          </dl>
          <div className="card-actions">
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={submitListing}
            >
              {pending ? copy.submitting : admin ? copy.submitAdmin : copy.submitReview}
            </button>
            <button
              type="button"
              className="btn outline"
              disabled={pending}
              onClick={() => setReviewing(false)}
            >
              {copy.editButton}
            </button>
          </div>
        </div>
      ) : (
        <form className="form-stack" onSubmit={handleReview} noValidate aria-busy={pending || loadingOrgs}>
          <fieldset className="form-fields stack" disabled={pending || loadingOrgs}>
            <legend>{copy.sectionDetails}</legend>
            <div className="form-grid">
              <label className="wide" htmlFor="activity-field-providerId">
                {copy.providerLabel}
                <select
                  id="activity-field-providerId"
                  name="providerId"
                  required
                  value={values.providerId}
                  aria-invalid={Boolean(fieldErrors.providerId)}
                  aria-describedby={fieldErrors.providerId ? "activity-err-providerId" : undefined}
                  onChange={(e) => void selectProvider(e.target.value)}
                >
                  <option value="">{copy.providerPlaceholder}</option>
                  {page.items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {fieldErrors.providerId && (
                  <span id="activity-err-providerId" className="notice error">
                    {fieldErrors.providerId}
                  </span>
                )}
              </label>

              {page.pages > 1 && (
                <div className="card-actions wide">
                  {page.page > 1 && (
                    <button
                      type="button"
                      className="btn outline small"
                      onClick={() => void loadProviders(page.page - 1)}
                    >
                      {copy.prevOrgs}
                    </button>
                  )}
                  {page.page < page.pages && (
                    <button
                      type="button"
                      className="btn outline small"
                      onClick={() => void loadProviders(page.page + 1)}
                    >
                      {copy.moreOrgs}
                    </button>
                  )}
                  <span className="list-count">{copy.pageOf(page.page, page.pages)}</span>
                </div>
              )}

              {orgError && (
                <p className="notice error wide" role="alert">
                  {orgError}
                </p>
              )}

              {values.providerId && (branchLoading || branches.length > 0 || branchError) && (
                <label className="wide" htmlFor="activity-field-branchId">
                  {copy.branchLabel}
                  {branchLoading ? (
                    <p className="record-meta">{copy.branchLoading}</p>
                  ) : branches.length > 0 ? (
                    <select
                      id="activity-field-branchId"
                      name="branchId"
                      required
                      value={values.branchId}
                      aria-invalid={Boolean(fieldErrors.branchId)}
                      aria-describedby={fieldErrors.branchId ? "activity-err-branchId" : undefined}
                      onChange={(e) => updateField("branchId", e.target.value)}
                    >
                      {branches.length > 1 && (
                        <option value="">{copy.branchPlaceholder}</option>
                      )}
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="notice error">{branchError}</p>
                  )}
                  {fieldErrors.branchId && (
                    <span id="activity-err-branchId" className="notice error">
                      {fieldErrors.branchId}
                    </span>
                  )}
                </label>
              )}

              <label className="wide" htmlFor="activity-field-title">
                {copy.titleLabel}
                <input
                  id="activity-field-title"
                  name="title"
                  required
                  maxLength={200}
                  placeholder={copy.titleExample}
                  value={values.title}
                  aria-invalid={Boolean(fieldErrors.title)}
                  aria-describedby={fieldErrors.title ? "activity-err-title" : undefined}
                  onChange={(e) => updateField("title", e.target.value)}
                />
                {fieldErrors.title && (
                  <span id="activity-err-title" className="notice error">
                    {fieldErrors.title}
                  </span>
                )}
              </label>

              <label className="wide" htmlFor="activity-field-description">
                {copy.descriptionLabel}
                <span className="record-meta">{copy.descriptionHint}</span>
                <textarea
                  id="activity-field-description"
                  name="description"
                  minLength={10}
                  maxLength={8000}
                  required
                  value={values.description}
                  aria-invalid={Boolean(fieldErrors.description)}
                  aria-describedby={fieldErrors.description ? "activity-err-description" : undefined}
                  onChange={(e) => updateField("description", e.target.value)}
                />
                {fieldErrors.description && (
                  <span id="activity-err-description" className="notice error">
                    {fieldErrors.description}
                  </span>
                )}
              </label>

              <label htmlFor="activity-field-category">
                {copy.categoryLabel}
                <select
                  id="activity-field-category"
                  name="category"
                  value={values.category}
                  aria-invalid={Boolean(fieldErrors.category)}
                  onChange={(e) => updateField("category", e.target.value)}
                >
                  {ACTIVITY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="activity-field-area">
                {copy.areaLabel}
                <input
                  id="activity-field-area"
                  name="area"
                  required
                  maxLength={200}
                  placeholder={copy.areaExample}
                  value={values.area}
                  aria-invalid={Boolean(fieldErrors.area)}
                  aria-describedby={fieldErrors.area ? "activity-err-area" : undefined}
                  onChange={(e) => updateField("area", e.target.value)}
                />
                {fieldErrors.area && (
                  <span id="activity-err-area" className="notice error">
                    {fieldErrors.area}
                  </span>
                )}
              </label>
            </div>
          </fieldset>

          <fieldset className="form-fields stack" disabled={pending || loadingOrgs}>
            <legend>{copy.sectionSchedule}</legend>
            <div className="form-grid">
              <label htmlFor="activity-field-minAge">
                {copy.minAgeLabel}
                <input
                  id="activity-field-minAge"
                  name="minAge"
                  type="number"
                  min={0}
                  max={18}
                  required
                  value={values.minAge}
                  aria-invalid={Boolean(fieldErrors.minAge)}
                  aria-describedby={fieldErrors.minAge ? "activity-err-minAge" : undefined}
                  onChange={(e) => updateField("minAge", e.target.value)}
                />
                {fieldErrors.minAge && (
                  <span id="activity-err-minAge" className="notice error">
                    {fieldErrors.minAge}
                  </span>
                )}
              </label>

              <label htmlFor="activity-field-maxAge">
                {copy.maxAgeLabel}
                <input
                  id="activity-field-maxAge"
                  name="maxAge"
                  type="number"
                  min={0}
                  max={18}
                  required
                  value={values.maxAge}
                  aria-invalid={Boolean(fieldErrors.maxAge)}
                  aria-describedby={fieldErrors.maxAge ? "activity-err-maxAge" : undefined}
                  onChange={(e) => updateField("maxAge", e.target.value)}
                />
                {fieldErrors.maxAge && (
                  <span id="activity-err-maxAge" className="notice error">
                    {fieldErrors.maxAge}
                  </span>
                )}
              </label>

              <label htmlFor="activity-field-price">
                {copy.priceLabel}
                <input
                  id="activity-field-price"
                  name="price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={100000}
                  required
                  value={values.price}
                  aria-invalid={Boolean(fieldErrors.price)}
                  aria-describedby={fieldErrors.price ? "activity-err-price" : undefined}
                  onChange={(e) => updateField("price", e.target.value)}
                />
                {fieldErrors.price && (
                  <span id="activity-err-price" className="notice error">
                    {fieldErrors.price}
                  </span>
                )}
              </label>

              <label htmlFor="activity-field-capacity">
                {copy.capacityLabel}
                <input
                  id="activity-field-capacity"
                  name="capacity"
                  type="number"
                  min={1}
                  max={10000}
                  required
                  value={values.capacity}
                  aria-invalid={Boolean(fieldErrors.capacity)}
                  aria-describedby={fieldErrors.capacity ? "activity-err-capacity" : undefined}
                  onChange={(e) => updateField("capacity", e.target.value)}
                />
                {fieldErrors.capacity && (
                  <span id="activity-err-capacity" className="notice error">
                    {fieldErrors.capacity}
                  </span>
                )}
              </label>

              <label htmlFor="activity-field-startsAt">
                {copy.startsAtLabel}
                <input
                  id="activity-field-startsAt"
                  name="startsAt"
                  type="datetime-local"
                  required
                  value={values.startsAt}
                  aria-invalid={Boolean(fieldErrors.startsAt)}
                  aria-describedby={fieldErrors.startsAt ? "activity-err-startsAt" : undefined}
                  onChange={(e) => updateField("startsAt", e.target.value)}
                />
                {fieldErrors.startsAt && (
                  <span id="activity-err-startsAt" className="notice error">
                    {fieldErrors.startsAt}
                  </span>
                )}
              </label>

              <label htmlFor="activity-field-cutoffAt">
                {copy.cutoffAtLabel}
                <span className="record-meta">{copy.cutoffHint}</span>
                <input
                  id="activity-field-cutoffAt"
                  name="cutoffAt"
                  type="datetime-local"
                  required
                  value={values.cutoffAt}
                  aria-invalid={Boolean(fieldErrors.cutoffAt)}
                  aria-describedby={fieldErrors.cutoffAt ? "activity-err-cutoffAt" : undefined}
                  onChange={(e) => updateField("cutoffAt", e.target.value)}
                />
                {fieldErrors.cutoffAt && (
                  <span id="activity-err-cutoffAt" className="notice error">
                    {fieldErrors.cutoffAt}
                  </span>
                )}
              </label>
            </div>
          </fieldset>

          <fieldset className="form-fields stack" disabled={pending || loadingOrgs}>
            <legend>{copy.sectionPolicy}</legend>
            <div className="form-grid">
              <label className="wide" htmlFor="activity-field-policy">
                {copy.policyLabel}
                <span className="record-meta">{copy.policyHint}</span>
                <textarea
                  id="activity-field-policy"
                  name="policy"
                  minLength={10}
                  maxLength={8000}
                  required
                  value={values.policy}
                  aria-invalid={Boolean(fieldErrors.policy)}
                  aria-describedby={fieldErrors.policy ? "activity-err-policy" : undefined}
                  onChange={(e) => updateField("policy", e.target.value)}
                />
                {fieldErrors.policy && (
                  <span id="activity-err-policy" className="notice error">
                    {fieldErrors.policy}
                  </span>
                )}
              </label>

              {admin && (
                <label className="check-row wide">
                  <input
                    type="checkbox"
                    name="published"
                    checked={values.published}
                    onChange={(e) => updateField("published", e.target.checked)}
                  />
                  <span>{copy.publishNow}</span>
                </label>
              )}
            </div>
          </fieldset>

          <button className="btn" type="submit" disabled={pending || loadingOrgs}>
            {copy.reviewButton}
          </button>
        </form>
      )}
    </div>
  );
}

export function BookingStaffAssignment({
  providerId,
  bookingId,
}: {
  providerId: string;
  bookingId: string;
}) {
  const [assignments, setAssignments] = useState<Page<BookingAssignment> | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await request<Page<BookingAssignment>>(
        `/providers/${providerId}/bookings/${bookingId}/assignments`,
      );
      setAssignments(res);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [providerId, bookingId]);

  useEffect(() => {
    let active = true;
    void request<Page<BookingAssignment>>(
      `/providers/${providerId}/bookings/${bookingId}/assignments`,
    )
      .then((res) => {
        if (active) {
          setAssignments(res);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [providerId, bookingId]);

  return (
    <details className="panel section-gap">
      <summary>
        Assigned staff ({assignments ? assignments.total : "…"})
      </summary>
      <div className="section-gap">
        <p className="fine-print">
          Staff with booking permissions for this activity&rsquo;s branch can be
          assigned to handle this request.
        </p>
        {loading && <p role="status">Loading assignments…</p>}
        {error && (
          <p className="notice error" role="alert">
            {error}
          </p>
        )}
        {assignments && assignments.items.length === 0 && (
          <p className="record-meta">No staff currently assigned.</p>
        )}
        {assignments && (
          <div className="stack section-gap">
            {assignments.items.map((a) => (
              <div className="child-row" key={a.user_id}>
                <span>{a.email}</span>
                <MutationForm
                  label="Unassign"
                  onSuccess={load}
                  submit={() =>
                    request(
                      `/providers/${providerId}/bookings/${bookingId}/assignments`,
                      "PUT",
                      {
                        userId: a.user_id,
                        assigned: false,
                      },
                    )
                  }
                />
              </div>
            ))}
          </div>
        )}
        <div className="section-gap">
          <MutationForm
            label="Assign staff member"
            onSuccess={load}
            reset
            submit={(data) =>
              request(
                `/providers/${providerId}/bookings/${bookingId}/assignments`,
                "PUT",
                {
                  userId: String(data.get("userId")),
                  assigned: true,
                },
              )
            }
          >
            <label>
              Staff account ID
              <input
                name="userId"
                placeholder="User ID of branch booking staff"
                required
                pattern="[0-9a-fA-F-]{36}"
              />
            </label>
          </MutationForm>
        </div>
      </div>
    </details>
  );
}
export function ReviewForm({ bookingId, locale = "en" }: { bookingId: string; locale?: Locale }) {
  return (
    <details className="section-gap">
      <summary>{locale === "ar" ? "أضف تقييماً للنشاط" : "Leave a review"}</summary>
      <div className="section-gap">
        <MutationForm
          label={locale === "ar" ? "إرسال التقييم" : "Submit review"}
          reset
          submit={(data) =>
            request(`/bookings/${bookingId}/review`, "POST", {
              rating: Number(data.get("rating")),
              comment: String(data.get("comment") ?? ""),
            })
          }
        >
          <label>
            {locale === "ar" ? "التقييم (1 إلى 5)" : "Rating (1–5)"}
            <select name="rating" defaultValue="5" required>
              <option value="5">5</option>
              <option value="4">4</option>
              <option value="3">3</option>
              <option value="2">2</option>
              <option value="1">1</option>
            </select>
          </label>
          <label>
            {locale === "ar" ? "تعليقك" : "Comment"}
            <textarea name="comment" minLength={5} maxLength={1000} required />
          </label>
          <p className="fine-print">
            {locale === "ar"
              ? "تُراجع التقييمات قبل نشرها في صفحة النشاط."
              : "Reviews are moderated before appearing on the public activity page."}
          </p>
        </MutationForm>
      </div>
    </details>
  );
}
