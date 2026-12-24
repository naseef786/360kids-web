"use client";

import { useState, type FormEvent } from "react";
import { ACTIVITY_CATEGORIES } from "@/lib/activity-form";
import { errorMessage, request } from "@/lib/client-api";
import type { Locale } from "@/lib/i18n";

export type ParentPreferences = {
  preferred_area: string | null;
  preferred_categories: string[];
  email_recommendations_opt_in: boolean;
  push_recommendations_opt_in: boolean;
  updated_at: string | null;
};

export function PreferencesPanel({
  initial,
  locale,
}: {
  initial: ParentPreferences;
  locale: Locale;
}) {
  const ar = locale === "ar";
  const [preferredArea, setPreferredArea] = useState(initial.preferred_area ?? "");
  const [categories, setCategories] = useState<string[]>(initial.preferred_categories ?? []);
  const [emailOptIn, setEmailOptIn] = useState(Boolean(initial.email_recommendations_opt_in));
  const [pushOptIn, setPushOptIn] = useState(Boolean(initial.push_recommendations_opt_in));
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function toggleCategory(cat: string) {
    setSaved(false);
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat],
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setSaved(false);
    setError("");
    try {
      await request<ParentPreferences>("/preferences", "PUT", {
        preferredArea: preferredArea.trim() || null,
        preferredCategories: categories,
        emailRecommendationsOptIn: emailOptIn,
        pushRecommendationsOptIn: pushOptIn,
      });
      setSaved(true);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={save} aria-busy={pending}>
      <p className="record-meta">
        {ar
          ? "اختيارية بالكامل. تساعدنا هذه التفضيلات في ترتيب الأنشطة البديلة داخل التطبيق ولا تتضمن أي بيانات شخصية للأطفال."
          : "Completely optional. These preferences help rank alternative suggestions inside the app and never include child personal data."}
      </p>
      <label>
        {ar ? "المنطقة المفضلة (اختياري)" : "Preferred neighbourhood (optional)"}
        <input
          value={preferredArea}
          onChange={(e) => {
            setPreferredArea(e.target.value);
            setSaved(false);
          }}
          maxLength={100}
          placeholder={ar ? "مثال: دبي مارينا" : "e.g. Dubai Marina"}
        />
      </label>
      <fieldset className="form-fields" disabled={pending}>
        <legend>{ar ? "الاهتمامات المفضلة (اختياري)" : "Preferred categories (optional)"}</legend>
        <div className="checkbox-row">
          {ACTIVITY_CATEGORIES.map((cat) => (
            <label key={cat} className="inline-check">
              <input
                type="checkbox"
                checked={categories.includes(cat)}
                onChange={() => toggleCategory(cat)}
              />
              <span>{cat}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="form-fields" disabled={pending}>
        <legend>
          {ar ? "إشعارات الاقتراحات (اختياري)" : "Recommendation updates (optional)"}
        </legend>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={emailOptIn}
            onChange={(e) => {
              setEmailOptIn(e.target.checked);
              setSaved(false);
            }}
          />
          <span>
            {ar
              ? "أوافق على استلام اقتراحات أنشطة عبر البريد الإلكتروني عند تفعيل الخدمة"
              : "Opt in to activity suggestion emails when enabled"}
          </span>
        </label>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={pushOptIn}
            onChange={(e) => {
              setPushOptIn(e.target.checked);
              setSaved(false);
            }}
          />
          <span>
            {ar
              ? "أوافق على استلام إشعارات اقتراحات على الهاتف عند تفعيل الخدمة"
              : "Opt in to activity suggestion push notifications when enabled"}
          </span>
        </label>
        <p className="fine-print">
          {ar
            ? "تُرسل تحديثات الحجز الأساسية بشكل منفصل. لا تتضمن المعاينات أي أسماء أطفال أو تواريخ ميلاد."
            : "Essential booking updates are sent separately. Previews never contain child names or dates of birth."}
        </p>
      </fieldset>
      <button className="btn small" disabled={pending}>
        {pending ? (ar ? "جارٍ الحفظ…" : "Saving…") : ar ? "حفظ التفضيلات" : "Save preferences"}
      </button>
      {saved && (
        <p className="notice" role="status">
          {ar ? "تم حفظ التفضيلات." : "Preferences saved."}
        </p>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
