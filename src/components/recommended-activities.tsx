import type { Locale } from "@/lib/i18n";
import { parentCopy } from "@/lib/parent-copy";
import { dateTime, money } from "@/lib/types";
import { RecommendationLink, type RecommendationTrigger } from "./recommendation-link";

export type RelaxedFilter = "area" | "category";

export type RecommendationItem = {
  id: string;
  title: string;
  description: string;
  provider_name: string;
  category: string;
  area: string;
  min_age: number;
  max_age: number;
  price_fils: number;
  next_session_starts_at: string;
  match_tier: "exact" | "same_category" | "same_area" | "saved_interest" | "upcoming";
  relaxed_filters: RelaxedFilter[];
};

export type RecommendationResponse = {
  items: RecommendationItem[];
  total: number;
  availability_note: "provider_checks_availability";
  multi_age_mismatch: boolean;
  relaxed_applied: boolean;
};

function relaxedLabel(filter: RelaxedFilter, locale: Locale): string {
  if (locale === "ar") {
    return filter === "area" ? "منطقة أخرى" : "فئة أخرى";
  }
  return filter === "area" ? "Different neighbourhood" : "Different category";
}

export function RecommendedActivities({
  items,
  locale,
  multiAgeMismatch = false,
  heading,
  note,
  trigger = "empty_search",
}: {
  items: RecommendationItem[];
  locale: Locale;
  multiAgeMismatch?: boolean;
  heading?: string;
  note?: string;
  trigger?: RecommendationTrigger;
}) {
  const ar = locale === "ar";
  const copy = parentCopy[locale];

  if (!items.length && !multiAgeMismatch) return null;

  return (
    <section
      className="panel stack"
      aria-label={heading ?? (ar ? "أنشطة بديلة مقترحة" : "Suggested alternatives")}
    >
      <div>
        <h2>{heading ?? (ar ? "أنشطة بديلة مقترحة" : "Suggested alternatives")}</h2>
        <p className="record-meta">
          {note ??
            (ar
              ? "خيارات منشورة بمواعيد قادمة. المزوّد يتحقق من التوفر ولا يُحجز أي مكان تلقائياً."
              : "Published options with upcoming sessions. The provider checks availability — no place is reserved automatically.")}
        </p>
      </div>
      {multiAgeMismatch ? (
        <p className="notice">
          {ar
            ? "لا يوجد نشاط واحد يغطي جميع الأعمار المختارة. جرّب البحث حسب عمر كل طفل على حدة."
            : "No single activity covers all selected ages. Try searching separately for each child’s age."}
        </p>
      ) : (
        <div className="cards">
          {items.map((item, position) => (
            <article className="record-card" key={item.id}>
              <div className="card-body">
                {item.relaxed_filters.length > 0 && (
                  <p className="badge aqua">
                    {item.relaxed_filters.map((f) => relaxedLabel(f, locale)).join(" · ")}
                  </p>
                )}
                <h3>{item.title}</h3>
                <p className="record-meta">
                  {item.provider_name} · {item.category} · {item.area}
                </p>
                <p className="record-meta">
                  {copy.ages} {item.min_age}–{item.max_age} {copy.years} · {money(item.price_fils, locale)}
                </p>
                <p className="fine-print">
                  {ar ? "الموعد القادم:" : "Next session:"} {dateTime(item.next_session_starts_at, locale)}
                </p>
                <p className="fine-print">
                  {ar ? "المزوّد يتحقق من التوفر" : "Provider checks availability"}
                </p>
              </div>
              <div className="card-actions">
                <RecommendationLink
                  className="btn small outline"
                  href={`/activities/${item.id}`}
                  trigger={trigger}
                  activityId={item.id}
                  position={position}
                  relaxedFilters={item.relaxed_filters}
                >
                  {copy.viewActivity}
                </RecommendationLink>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
