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
  Child,
  Page,
  Provider,
  Session,
  Identity,
} from "@/lib/types";
import { bookingControls } from "@/lib/permissions";
import { StepUpNotice } from "./step-up-notice";
import { money, dateTime } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import type { ParentCopy } from "@/lib/parent-copy";
import { clearBookingIntent, readBookingIntent, saveBookingIntent } from "@/lib/booking-intent";
export function MutationForm<Result = unknown>({
  children,
  submit,
  onSuccess,
  reset = false,
  label = "Save",
  className = "form-stack",
  disabled = false,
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
    if(sending.current || disabled) return;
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
      <button className="btn" disabled={pending || disabled}>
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
}: {
  activity: Activity;
  childrenPage: Page<Child> | null;
  sessionsPage: Page<Session>;
  signedIn: boolean;
  emailVerified: boolean;
  locale: Locale;
  copy: ParentCopy["request"];
}) {
  const router = useRouter();
  const [children, setChildren] = useState(childrenPage),
    [selected, setSelected] = useState<string[]>([]),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const [sessionPage, setSessionPage] = useState(sessionsPage),
    [sessionId, setSessionId] = useState("");
  const [childCount, setChildCount] = useState(1);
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
        <h2>{copy.signInIntroTitle}</h2>
        <p className="record-meta">
          {copy.from} {money(activity.price_fils, locale)} {copy.perChild}
        </p>
        <p className="record-meta">{copy.signInIntro}</p>
        <label>{copy.chooseSession}
          <select value={sessionId} onChange={(event) => {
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
        <p className="fine-print">{copy.draftNote}</p>
        <p className="fine-print">
          {locale === "ar"
            ? "لن نطلب أسماء الأطفال أو تواريخ ميلادهم حتى تسجّل الدخول. اختيار الموعد والعدد فقط محفوظ على هذا الجهاز لمدة تصل إلى سبعة أيام."
            : "We will not ask for children’s names or dates of birth until you sign in. Only this session and participant count are kept on this device for up to seven days."}
        </p>
        {error && <p className="notice error" role="alert">{error}</p>}
        <div className="card-actions">
          <Link className="btn" href={`/login?next=/activities/${activity.id}`}>
            {locale === "ar" ? "حفظ الاختيار وتسجيل الدخول" : "Save selection & sign in"}
          </Link>
          <Link className="btn outline" href={`/signup?next=/activities/${activity.id}`}>
            {locale === "ar" ? "إنشاء حساب ولي أمر" : "Create parent account"}
          </Link>
        </div>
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
        </MutationForm>
      )}
    </aside>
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
export function ProviderApplication() {
  return (
    <MutationForm
      label="Submit partner application"
      reset
      submit={(data) =>
        request("/providers", "POST", {
          name: data.get("name"),
          description: data.get("description"),
        })
      }
    >
      <label>
        Organization name
        <input name="name" required maxLength={200} />
      </label>
      <label>
        About your organization
        <textarea name="description" minLength={10} maxLength={4000} required />
      </label>
      <p className="fine-print">
        The platform team reviews your application before partner access becomes
        available.
      </p>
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
}: {
  providers: Page<Provider>;
  admin?: boolean;
}) {
  const [page, setPage] = useState(providers),
    [error, setError] = useState(""),
    [selected, setSelected] = useState(""),
    [loading,setLoading] = useState(false);
  const sequence = useRef(0);
  async function load(pageNumber: number) {
    const ticket = ++sequence.current;
    setLoading(true);
    try {
      const next = await request<Page<Provider>>(
          `/providers?status=approved&page=${pageNumber}&pageSize=20`,
        );
      if(ticket !== sequence.current) return;
      setPage(next);
      setSelected("");
      setError("");
    } catch (e) {
      if(ticket === sequence.current) setError(errorMessage(e));
    } finally { if(ticket === sequence.current) setLoading(false); }
  }
  return (
    <MutationForm
      label={admin ? "Create activity" : "Submit activity for review"}
      reset
      disabled={loading}
      onSuccess={() => setSelected("")}
      submit={(data) =>
        request("/activities", "POST", {
          providerId: selected,
          title: data.get("title"),
          description: data.get("description"),
          category: data.get("category"),
          area: data.get("area"),
          minAge: Number(data.get("minAge")),
          maxAge: Number(data.get("maxAge")),
          priceFils: Math.round(Number(data.get("price")) * 100),
          policy: data.get("policy"),
          published: admin && data.get("published") === "on",
          startsAt: new Date(
            String(data.get("startsAt")) + "+04:00",
          ).toISOString(),
          cutoffAt: new Date(
            String(data.get("cutoffAt")) + "+04:00",
          ).toISOString(),
          capacity: Number(data.get("capacity")),
        })
      }
    >
      <div className="form-grid">
        <label className="wide">
          Provider organization
          <select
            name="providerId"
            required
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Choose an approved provider</option>
            {page.items.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        {page.pages > 1 && (
          <div className="card-actions wide">
            {page.page > 1 && (
              <button
                type="button"
                className="btn outline small"
                onClick={() => load(page.page - 1)}
              >
                Previous organizations
              </button>
            )}
            {page.page < page.pages && (
              <button
                type="button"
                className="btn outline small"
                onClick={() => load(page.page + 1)}
              >
                More organizations
              </button>
            )}
            <span className="list-count">
              Page {page.page} of {page.pages}
            </span>
          </div>
        )}
        {error && (
          <p className="notice error wide" role="alert">
            {error}
          </p>
        )}
        <label className="wide">
          Activity title
          <input name="title" required maxLength={200} />
        </label>
        <label className="wide">
          Description
          <textarea
            name="description"
            minLength={10}
            maxLength={8000}
            required
          />
        </label>
        <label>
          Category
          <select name="category">
            {[
              "Indoor play",
              "Outdoors",
              "Sports",
              "Arts",
              "Music",
              "Learning",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Area
          <input name="area" required maxLength={200} />
        </label>
        <label>
          Minimum age
          <input name="minAge" type="number" min={0} max={18} required />
        </label>
        <label>
          Maximum age
          <input name="maxAge" type="number" min={0} max={18} required />
        </label>
        <label>
          Price per child (AED)
          <input
            name="price"
            type="number"
            step="0.01"
            min="0.01"
            max={100000}
            required
          />
        </label>
        <label>
          Places available
          <input name="capacity" type="number" min={1} max={10000} required />
        </label>
        <label>
          Session starts (Dubai time)
          <input name="startsAt" type="datetime-local" required />
        </label>
        <label>
          Request cutoff (Dubai time)
          <input name="cutoffAt" type="datetime-local" required />
        </label>
        <label className="wide">
          Cancellation policy
          <textarea name="policy" minLength={10} maxLength={8000} required />
        </label>
        {admin && (
          <label className="check-row wide">
            <input type="checkbox" name="published" />
            <span>Publish immediately</span>
          </label>
        )}
      </div>
    </MutationForm>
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
