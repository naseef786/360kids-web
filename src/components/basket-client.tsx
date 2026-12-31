"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { request, errorMessage } from "@/lib/client-api";
import { readBasket, removeBasketItem, type BasketItem } from "@/lib/basket";
import type { Locale } from "@/lib/i18n";
import { dateTime, money, type Child } from "@/lib/types";

type BasketResult =
  | { clientKey: string; ok: true; id: string }
  | { clientKey: string; ok: false; status: number; message: string };

export function BasketClient({
  childrenProfiles,
  emailVerified,
  locale,
}: {
  childrenProfiles: Child[];
  emailVerified: boolean;
  locale: Locale;
}) {
  const ar = locale === "ar";
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [items, setItems] = useState<BasketItem[]>(() =>
    typeof window === "undefined" ? [] : readBasket(localStorage),
  );
  const [selectedChildren, setSelectedChildren] = useState<Record<string, string[]>>({});
  const [acceptedPolicies, setAcceptedPolicies] = useState<Record<string, boolean>>({});
  const [results, setResults] = useState<Record<string, BasketResult>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);

  function toggleChild(clientKey: string, childId: string) {
    setSelectedChildren((prev) => {
      const current = prev[clientKey] ?? [];
      const next = current.includes(childId)
        ? current.filter((id) => id !== childId)
        : current.length < 10
          ? [...current, childId]
          : current;
      return { ...prev, [clientKey]: next };
    });
  }

  function removeItem(clientKey: string) {
    setItems(removeBasketItem(localStorage, clientKey));
    setResults((prev) => {
      const copy = { ...prev };
      delete copy[clientKey];
      return copy;
    });
  }

  async function submitKeys(targetItems: BasketItem[]) {
    if (sending.current || !targetItems.length) return;
    setError("");
    for (const item of targetItems) {
      if (!(selectedChildren[item.clientKey] ?? []).length) {
        setError(
          ar
            ? `اختر طفلاً واحداً على الأقل لنشاط "${item.title}".`
            : `Select at least one child for "${item.title}".`,
        );
        return;
      }
      if (!acceptedPolicies[item.clientKey]) {
        setError(
          ar
            ? `يرجى الموافقة على سياسة الإلغاء لنشاط "${item.title}".`
            : `Accept the cancellation policy for "${item.title}".`,
        );
        return;
      }
    }
    sending.current = true;
    setPending(true);
    try {
      const payload = {
        items: targetItems.map((item) => ({
          clientKey: item.clientKey,
          sessionId: item.sessionId,
          activityVersion: item.activityVersion,
          childIds: selectedChildren[item.clientKey] ?? [],
          policyAccepted: true as const,
        })),
      };
      const key = crypto.randomUUID();
      const response = await request<BasketResult[]>("/bookings/basket", "POST", payload, key);
      const nextResults: Record<string, BasketResult> = { ...results };
      let remaining = readBasket(localStorage);
      for (const r of response) {
        nextResults[r.clientKey] = r;
        if (r.ok) {
          remaining = removeBasketItem(localStorage, r.clientKey);
        }
      }
      setResults(nextResults);
      setItems(remaining);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  const succeeded = Object.values(results).filter((r): r is Extract<BasketResult, { ok: true }> => r.ok);
  const failedItems = items.filter((item) => results[item.clientKey] && !results[item.clientKey].ok);
  const totalFils = items.reduce(
    (sum, item) => sum + item.priceFils * (selectedChildren[item.clientKey]?.length ?? 0),
    0,
  );

  if (!hydrated) {
    return (
      <section className="panel" aria-busy="true">
        <p className="record-meta">{ar ? "جارٍ تحميل السلة…" : "Loading basket…"}</p>
      </section>
    );
  }

  return (
    <div className="stack">
      <p className="notice">
        {ar
          ? "تُرسل كل فعالية في السلة كطلب مستقل. نجاح عنصر لا يعني تأكيد الحجز، ويمكنك إعادة محاولة العناصر الفاشلة فقط."
          : "Each item is submitted as an independent request (not all-or-nothing). Submitting does not reserve or confirm places, and failed items can be retried individually."}
      </p>

      {!emailVerified && (
        <p className="notice error" role="alert">
          {ar
            ? "يرجى تأكيد بريدك الإلكتروني قبل إرسال طلبات الحجز."
            : "Verify your email address before submitting booking requests."}
        </p>
      )}

      {succeeded.length > 0 && (
        <section className="panel stack" role="status">
          <h2>{ar ? "الطلبات المُرسلة بنجاح" : "Submitted requests"}</h2>
          {succeeded.map((entry) => (
            <div key={entry.clientKey} className="section-heading">
              <span>{ar ? "تم استلام الطلب (بانتظار مراجعة المزوّد)" : "Request received (awaiting provider)"}</span>
              <Link className="btn outline small" href={`/parent/bookings/${entry.id}`}>
                {ar ? "عرض الطلب ←" : "View request →"}
              </Link>
            </div>
          ))}
        </section>
      )}

      {!items.length ? (
        <section className="panel stack">
          <h2>{ar ? "سلة الطلبات فارغة" : "Your request basket is empty"}</h2>
          <p className="record-meta">
            {ar
              ? "أضف أنشطة ومواعيد من صفحة الأنشطة لإرسالها معاً كطلبات مستقلة."
              : "Add sessions from activity pages to submit multiple independent booking requests together."}
          </p>
          <div className="card-actions">
            <Link className="btn" href="/parent/activities">
              {ar ? "استكشف الأنشطة" : "Explore activities"}
            </Link>
          </div>
        </section>
      ) : (
        <>
          <div className="stack">
            {items.map((item) => {
              const chosen = selectedChildren[item.clientKey] ?? [];
              const res = results[item.clientKey];
              return (
                <article className="record-card stack" key={item.clientKey}>
                  <div className="section-heading">
                    <div>
                      <h3>{item.title}</h3>
                      <p className="record-meta">
                        {item.area} · {dateTime(item.startsAt, locale)} ({ar ? "بتوقيت دبي" : "Dubai time"})
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn outline small"
                      disabled={pending}
                      onClick={() => removeItem(item.clientKey)}
                    >
                      {ar ? "إزالة" : "Remove"}
                    </button>
                  </div>
                  <p className="fine-print">
                    {money(item.priceFils, locale)} {ar ? "لكل طفل" : "per child"} ·{" "}
                    <strong>{money(item.priceFils * chosen.length, locale)}</strong>
                  </p>
                  {childrenProfiles.length === 0 ? (
                    <p className="notice">
                      {ar ? "أضف ملف طفل أولاً." : "Add a child profile first."}{" "}
                      <Link className="text-link" href="/parent/profile">
                        {ar ? "إدارة الأطفال" : "Manage children"}
                      </Link>
                    </p>
                  ) : (
                    <fieldset className="stack">
                      <legend>{ar ? "اختر الأطفال لهذا الموعد" : "Children for this session"}</legend>
                      <div className="chip-row">
                        {childrenProfiles.map((child) => (
                          <label className="inline-check" key={child.id}>
                            <input
                              type="checkbox"
                              disabled={pending}
                              checked={chosen.includes(child.id)}
                              onChange={() => toggleChild(item.clientKey, child.id)}
                            />
                            <span>{child.first_name}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  <details>
                    <summary>{ar ? "سياسة الإلغاء" : "Cancellation policy"}</summary>
                    <p className="details-policy">{item.policy}</p>
                  </details>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      disabled={pending}
                      checked={Boolean(acceptedPolicies[item.clientKey])}
                      onChange={(e) =>
                        setAcceptedPolicies((prev) => ({
                          ...prev,
                          [item.clientKey]: e.target.checked,
                        }))
                      }
                    />
                    <span>{ar ? "أوافق على سياسة الإلغاء لهذا النشاط." : "I accept this activity’s cancellation policy."}</span>
                  </label>
                  {res && !res.ok && (
                    <p className="notice error" role="alert">
                      {res.message}
                    </p>
                  )}
                </article>
              );
            })}
          </div>

          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}

          <div className="panel stack">
            <div className="request-estimate" aria-live="polite">
              <span>{ar ? "الإجمالي التقديري للطلبات" : "Estimated total across items"}</span>
              <strong>{money(totalFils, locale)}</strong>
              <small>
                {items.length} {items.length === 1 ? (ar ? "نشاط" : "item") : (ar ? "أنشطة" : "items")}
              </small>
            </div>
            <div className="card-actions">
              <button
                type="button"
                className="btn"
                disabled={pending || !emailVerified || childrenProfiles.length === 0}
                onClick={() => void submitKeys(items)}
              >
                {pending
                  ? ar ? "جارٍ إرسال الطلبات…" : "Submitting requests…"
                  : ar ? "إرسال جميع الطلبات المستقلة" : "Submit independent requests"}
              </button>
              {failedItems.length > 0 && failedItems.length < items.length && (
                <button
                  type="button"
                  className="btn outline"
                  disabled={pending || !emailVerified}
                  onClick={() => void submitKeys(failedItems)}
                >
                  {ar ? `إعادة محاولة العناصر الفاشلة (${failedItems.length})` : `Retry failed items (${failedItems.length})`}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
