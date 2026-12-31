import Image from "next/image";
import { Icon } from "./icon";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { canUseAdminPath, operatorHome } from "@/lib/permissions";
import { backend, identity, requireIdentity } from "@/lib/server-api";
import { pageQuery, type Search } from "@/lib/page-query";
import type {
  Activity,
  Booking,
  Child,
  Page,
  Provider,
  Operations,
  Session,
  SubscriptionPlan,
} from "@/lib/types";
import { money, dateTime, stateLabel } from "@/lib/types";
import {
  bookingDeadline,
  operatorBookingAction,
  paymentStatusLabel,
  refundStatusLabel,
} from "@/lib/booking-view";
import { displayReference } from "@/lib/display-reference";
import { serverDictionary } from "@/lib/server-locale";
import {
  bookingStatusCopy,
  parentCopy,
  type ParentCopy,
} from "@/lib/parent-copy";
import type { Locale } from "@/lib/i18n";
import { Empty, Pager, Shell, Title } from "./shell";
import { CatalogueEditor } from "./catalogue-editor";
import { BookingStatusFilter } from "./booking-status-filter";
import { ExploreFilters } from "./explore-filters";
import { RecommendedActivities, type RecommendationResponse } from "./recommended-activities";
import { PreferencesPanel, type ParentPreferences } from "./preferences-panel";
import { collectionHref, DEFAULT_COLLECTIONS, parseCollections, parseTheme } from "@/lib/storefront";
import {
  AccountDeletionForm,
  ActivityForm,
  BookingActions,
  BookingRequest,
  BookingStaffAssignment,
  ChildEditor,
  CorrectionForm,
  ProviderApplication,
  ProviderReview,
  Publication,
  ReviewForm,
  SaveButton,
  StripeTestPayment,
} from "./mutations";
function categoryPhoto(category: string) {
  const c = category.toLowerCase();
  if (/(swim|sport|outdoor|fitness|football|basketball|gym|dance|yoga|kickbox)/.test(c)) {
    return "/activities/movement.jpg";
  }
  if (/(art|music|creat|workshop|party|etiquette)/.test(c)) {
    return "/activities/creativity.jpg";
  }
  return "/activities/discovery.jpg";
}
function CategoryCover({ category }: { category: string }) {
  const tone = ["Swimming", "Sports", "Outdoors"].includes(category) ? "water"
    : ["STEM", "Learning", "Nature"].includes(category) ? "garden"
    : category === "Music" ? "music" : "studio";
  return (
    <div className={`category-cover cover-${tone} activity-image`} aria-hidden="true">
      <Image
        src={categoryPhoto(category)}
        alt=""
        fill
        sizes="(max-width: 640px) 120px, 360px"
        style={{ objectFit: "cover" }}
      />
      <span className="cover-scrim" />
      <span className="cover-pill">{category}</span>
    </div>
  );
}

export const STANDARD_CATEGORIES = [
  "Sports",
  "Arts",
  "Music",
  "Learning",
  "Outdoors",
  "Indoor play",
  "STEM",
  "Swimming",
  "Nature",
];
export function ActivityCards({
  items,
  locale,
  copy,
  saved = false,
}: {
  items: Activity[];
  locale: Locale;
  copy: ParentCopy;
  saved?: boolean;
}) {
  return (
    <div className="activity-grid programme-grid">
      {items.map((a) => (
        <article className="activity-card" key={a.id}>
          <CategoryCover category={a.category} />
          <div className="activity-body">
            <div className="activity-meta-row">
              <span className="meta-pill">{copy.ages} {a.min_age}–{a.max_age}</span>
              {a.area ? <span className="meta-area">{a.area}</span> : null}
            </div>
            <h3><Link className="programme-link" href={`/activities/${a.id}`}>{a.title}</Link></h3>
            <p className="programme-place">{a.provider_name}</p>
            <div className="activity-card-footer">
              <p className="programme-price">
                <strong>{money(a.price_fils, locale)}</strong>
                <span>{copy.perChild}</span>
              </p>
              <span className="card-cta-hint" aria-hidden="true">
                {locale === "ar" ? "عرض ←" : "View →"}
              </span>
            </div>
            <p className="fine-print">
              {locale === "ar" ? "طلب حجز · يتحقق المزود من التوفر" : "Request to book · Provider checks availability"}
            </p>
            <SaveButton key={`${a.id}-${saved || a.is_saved}`} id={a.id} initial={saved || a.is_saved} cardTitle={a.title} locale={locale} />
          </div>
        </article>
      ))}
    </div>
  );
}
export function Filters({
  query,
  copy,
  categories,
}: {
  query: Record<string, string>;
  copy: ParentCopy;
  categories: string[];
}) {
  return (
    <form className="panel live-filters" action="/parent/activities">
      <label>
        {copy.activity}
        <input
          name="q"
          type="search"
          placeholder={copy.searchPlaceholder}
          defaultValue={query.q}
        />
      </label>
      <label>
        {copy.childAge}
        <select name="age" defaultValue={query.age ?? ""}>
          <option value="">{copy.allAges}</option>
          {Array.from({ length: 18 }, (_, i) => (
            <option key={i} value={i}>
              {i} {copy.years}
            </option>
          ))}
        </select>
      </label>
      <label>
        {copy.area}
        <input
          name="area"
          placeholder={copy.areaPlaceholder}
          defaultValue={query.area}
        />
      </label>
      {(categories.length > 0 || query.category) && <label>
        {copy.category}
        <select name="category" defaultValue={query.category ?? ""}>
          <option value="">{copy.allActivities}</option>
          {[...new Set([...categories, ...(query.category ? [query.category] : [])])].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>}
      <button className="btn">{copy.exploreActivities}</button>
    </form>
  );
}
export async function DiscoveryScreen() {
  const { locale } = await serverDictionary();
  const copy = parentCopy[locale];
  const session = await identity();
  let data: Page<Activity>;
  let collectionsPage: { body?: string; published?: boolean } | null = null;
  let themePage: { body?: string; published?: boolean } | null = null;
  try {
    [data, collectionsPage, themePage] = await Promise.all([
      backend<Page<Activity>>("/activities?page=1&pageSize=3", session?.token),
      backend<{ body?: string; published?: boolean } | null>("/content/collections").catch(() => null),
      backend<{ body?: string; published?: boolean } | null>("/content/theme").catch(() => null),
    ]);
  } catch {
    return <Shell actor={session?.actor} publicPage>
      <section className="discovery-section" role="alert">
        <span className="eyebrow">360 KIDS ACTIVITY</span>
        <h1>{locale === "ar" ? "تعذّر تحميل الأنشطة حالياً" : "Activities are temporarily unavailable"}</h1>
        <p className="section-note">{locale === "ar" ? "لا يمكننا عرض الأنشطة المباشرة الآن. يُرجى المحاولة مرة أخرى لاحقاً. لم يتم إرسال أي طلب حجز." : "We can’t load live activities right now. Please try again shortly. No booking request has been sent."}</p>
        <div className="card-actions">
          <Link className="btn" href="/">{locale === "ar" ? "إعادة المحاولة" : "Try again"}</Link>
          {process.env.NODE_ENV !== "production" && <Link className="btn outline" href="/preview">{locale === "ar" ? "معاينة تجريبية ببيانات وهمية" : "View fictional UI preview"}</Link>}
        </div>
      </section>
    </Shell>;
  }
  const savedCollections = collectionsPage?.published !== false ? parseCollections(collectionsPage?.body).filter((c) => c.published) : [];
  const collections = savedCollections.length > 0 ? savedCollections : DEFAULT_COLLECTIONS;
  const theme = themePage?.published !== false ? parseTheme(themePage?.body) : parseTheme(null);
  const categories = [...new Set([...data.items.map((activity) => activity.category), ...STANDARD_CATEGORIES])];
  return (
    <Shell actor={session?.actor} publicPage>
      <div className={`storefront-preset-${theme.preset}`}>
      {theme.announcement && (
        <p className="announcement-bar" role="status">{theme.announcement}</p>
      )}
      <section className="discovery-hero connected-hero">
        <div className="hero-copy">
          <span className="eyebrow">{theme.heroEyebrow || copy.heroEyebrow}</span>
          <h1>{theme.heroTitle || copy.heroTitle}</h1>
          <p>{theme.heroText || copy.heroText}</p>
          <form className="hero-search" action="/parent/activities" role="search">
            <input type="search" name="q" aria-label={copy.activity} placeholder={copy.searchPlaceholder} />
            <button className="btn" aria-label={locale === "ar" ? "بحث" : "Search activities"}>
              <Icon name="search" />
            </button>
          </form>
        </div>
        <Image
          className="hero-photo"
          src="/activities/discovery.jpg"
          alt={locale === "ar" ? "أطفال يستكشفون أنشطة تعليمية وإبداعية في دبي" : "Children exploring learning and creative activities in Dubai"}
          width={1024}
          height={600}
          sizes="(max-width: 650px) 1px, 45vw"
          priority
        />
      </section>
      </div>
      <section className="discovery-section">
        <div className="section-heading">
          <h2>{copy.discoverNew}</h2>
          <Link className="text-link" href="/parent/activities">
            {locale === "ar" ? `${copy.viewAll} ←` : `${copy.viewAll} →`}
          </Link>
        </div>
        {data.total ? (
          <ActivityCards items={data.items} locale={locale} copy={copy} />
        ) : (
          <Empty
            title={copy.emptyActivitiesTitle}
            note={copy.emptyActivitiesNote}
          />
        )}
      </section>
      {collections.length > 0 && (
        <section className="discovery-section" id="collections">
          <h2>{locale === "ar" ? "مجموعات مختارة" : "Curated Collections"}</h2>
          <div className="collection-grid">
            {collections.map((c) => (
              <Link key={c.id} href={collectionHref(c)} className={`collection-card tone-${c.tone}`}>
                {c.badge && <span className="badge aqua">{c.badge}</span>}
                <h3>{c.title}</h3>
                {c.subtitle && <p>{c.subtitle}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
      <details className="discovery-section category-directory" id="categories">
        <summary>{copy.exploreByCategory}</summary>
        <div className="category-grid">
          {categories.map((category, i) => (
            <Link
              className={`category-tile tile-${i % 3}`}
              key={category}
              href={`/parent/activities?category=${encodeURIComponent(category)}`}
            >
              <Icon name={category} size={36} />
              {category}
            </Link>
          ))}
        </div>
      </details>
      <section className="discovery-section" id="how-it-works">
        <h2>{copy.journeyTitle}</h2>
        <div className="how-grid">
          {[
            [
              "01",
              copy.requestPlace,
              copy.requestPlaceNote,
            ],
            [
              "02",
              copy.reviewResponse,
              copy.reviewResponseNote,
            ],
            [
              "03",
              copy.confirmBooking,
              copy.confirmBookingNote,
            ],
          ].map(([n, t, d]) => (
            <article key={n}>
              <span>{n}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </article>
          ))}
        </div>
      </section>
    </Shell>
  );
}
export async function CatalogueScreen({
  searchParams,
}: {
  searchParams: Search;
}) {
  const { locale } = await serverDictionary();
  const copy = parentCopy[locale];
  const query = await pageQuery(searchParams, ["q","age","area","category"]);
  const session = await identity();
  let data: Page<Activity>;
  try {
    data = await backend<Page<Activity>>(`/activities?${new URLSearchParams(query)}`, session?.token);
  } catch {
    return (
      <Shell actor={session?.actor} publicPage>
        <Title title={copy.exploreActivities} />
        <section className="panel stack" role="alert">
          <h2>{locale === "ar" ? "تعذّر تحميل الأنشطة" : "Couldn’t load activities"}</h2>
          <p className="record-meta">
            {locale === "ar"
              ? "قد يكون الخادم قيد التشغيل الآن. احتفظ بفلاترك وأعد المحاولة بعد لحظات."
              : "The service may be waking up. Your filters are kept, so please try again in a moment."}
          </p>
          <div className="card-actions">
            <Link
              className="btn small"
              href={"/parent/activities?" + new URLSearchParams(query).toString()}
            >
              {locale === "ar" ? "إعادة المحاولة" : "Retry"}
            </Link>
          </div>
        </section>
      </Shell>
    );
  }
  const hasFilters = Boolean(query.q || query.age || query.area || query.category);
  let recommendations: RecommendationResponse | null = null;
  if (!data.items.length && hasFilters) {
    const recParams = new URLSearchParams({ limit: "6" });
    if (query.category) recParams.set("category", query.category);
    if (query.area) recParams.set("area", query.area);
    if (query.age) {
      recParams.set("ageMin", query.age);
      recParams.set("ageMax", query.age);
    }
    recommendations = await backend<RecommendationResponse>(
      `/recommendations?${recParams.toString()}`,
      session?.token,
    ).catch(() => null);
  }
  const categories = [...new Set([...data.items.map((activity) => activity.category), ...STANDARD_CATEGORIES])];
  return (
    <Shell actor={session?.actor} publicPage>
      <Title title={copy.exploreActivities} />
      <ExploreFilters
        key={JSON.stringify(query)}
        query={query}
        copy={copy}
        categories={categories}
        locale={locale}
        totalCount={data.total}
        showResultSummary={true}
      />
      {data.items.length ? (
        <ActivityCards items={data.items} locale={locale} copy={copy} />
      ) : (
        <>
          <Empty
            title={hasFilters ? copy.noMatches : copy.emptyActivitiesTitle}
            note={hasFilters ? copy.noMatchesNote : copy.emptyActivitiesNote}
          >
            {hasFilters && <Link className="btn outline" href="/parent/activities">
              {copy.clearFilters}
            </Link>}
          </Empty>
          {recommendations && (
            <RecommendedActivities
              items={recommendations.items}
              locale={locale}
              multiAgeMismatch={recommendations.multi_age_mismatch}
              trigger="empty_search"
            />
          )}
        </>
      )}
      {(data.pages > 1 || data.page > 1) && <Pager data={data} query={query} base="/parent/activities" />}
    </Shell>
  );
}
export async function ActivityScreen({ id }: { id: string }) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const { locale } = await serverDictionary();
  const copy = parentCopy[locale];
  const session = await identity();
  const [a, children, sessions, reviews] = await Promise.all([
    backend<Activity>(`/activities/${id}`, session?.token),
    session ? backend<Page<Child>>("/children?page=1&pageSize=10", session.token) : null,
    backend<Page<Session>>(`/activities/${id}/sessions?pageSize=10`),
    backend<Page<{ id: string; rating: number; comment: string; created_at: string }>>(
      `/activities/${id}/reviews?pageSize=10`,
    ),
  ]);
  const demoMode =
    /\bdemo\b/i.test(a.title) ||
    /\bdemo\b/i.test(a.description) ||
    /\bdemo\b/i.test(a.policy);
  return (
    <Shell actor={session?.actor} publicPage>
      <Link className="text-link" href="/parent/activities">
        {locale === "ar" ? `→ ${copy.allActivitiesBack}` : `← ${copy.allActivitiesBack}`}
      </Link>
      <Title title={a.title} note={`${a.provider_name} · ${a.area}`} />
      <div className="detail-grid">
        <section>
          <CategoryCover category={a.category} />
          <div className="detail-info">
            <dl>
              <dt>{copy.ages}</dt>
              <dd>
                {a.min_age}–{a.max_age} {copy.years}
              </dd>
              <dt>{copy.area}</dt>
              <dd>{a.area}</dd>
              <dt>{copy.category}</dt>
              <dd>{a.category}</dd>
              <dt>{copy.perChild}</dt>
              <dd>{money(a.price_fils, locale)}</dd>
              <dt>{locale === "ar" ? "طريقة الحجز" : "Booking mode"}</dt>
              <dd>
                {locale === "ar"
                  ? "طلب حجز · يتحقق المزود من التوفر"
                  : "Request to book · Provider checks availability"}
              </dd>
              {sessions.items[0] && (
                <>
                  <dt>{copy.booking.session}</dt>
                  <dd>{dateTime(sessions.items[0].starts_at, locale)} ({copy.booking.dubaiTime})</dd>
                </>
              )}
            </dl>
            <div className="mobile-book-cta-bar">
              <a className="btn" href="#booking-panel">
                {session ? copy.request.title : (locale === "ar" ? "اطلب الحجز" : "Request to Book")} · {money(a.price_fils, locale)}
              </a>
            </div>
            <div>
              <h2>{copy.aboutActivity}</h2>
              <p className="section-gap">{a.description}</p>
            </div>
            <div>
              <h2>{copy.cancellationPolicy}</h2>
              <p className="section-gap">{a.policy}</p>
            </div>
            <SaveButton key={`${id}-${a.is_saved}`} id={id} initial={a.is_saved} locale={locale} />
            <div>
              <h2>{locale === "ar" ? "تقييمات العائلات" : "Family reviews"} ({reviews.total})</h2>
              {reviews.items.length ? (
                <div className="stack section-gap">
                  {reviews.items.map((r) => (
                    <article className="record-card" key={r.id}>
                      <strong>{r.rating} / 5</strong>
                      <p>{r.comment}</p>
                      <p className="fine-print">{dateTime(r.created_at, locale)}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="record-meta section-gap">
                  {locale === "ar" ? "لا توجد تقييمات منشورة بعد." : "No published reviews yet."}
                </p>
              )}
            </div>
          </div>
        </section>
        <BookingRequest
          key={`${a.id}-${a.version}-${children?.total ?? 0}`}
          activity={a}
          childrenPage={children}
          sessionsPage={sessions}
          signedIn={Boolean(session)}
          emailVerified={session?.actor.emailVerified === true}
          locale={locale}
          copy={copy.request}
          demoMode={demoMode}
        />
      </div>
    </Shell>
  );
}
export function BookingCards({
  items,
  locale,
  copy,
  role = "parent",
}: {
  items: Booking[];
  locale: Locale;
  copy: ParentCopy;
  role?: "parent" | "partner" | "admin";
}) {
  return (
    <div className="request-list">
      {items.map(b => {
        const deadline = bookingDeadline(b);
        const action = role === "parent"
          ? b.state === "PAYMENT_DUE" ? (locale === "ar" ? "راجع تعليمات الدفع" : "Review payment instructions") : bookingStatusCopy(locale, b.state).action
          : b.state === "REQUESTED" ? (locale === "ar" ? "راجع التوفر وأجب عن الطلب" : "Review availability and respond") : null;
        return <article className="request-row" key={b.id}>
          <span className="request-state" data-state={b.state}>{stateLabel(b.state, locale)}</span>
          <h3><Link href={`/${role}/bookings/${b.id}`}>{b.snapshot.title}</Link></h3>
          <p>{b.snapshot.provider} · {dateTime(b.snapshot.startsAt, locale)} ({copy.booking.dubaiTime})</p>
          <p>{b.quantity} {b.quantity === 1 ? copy.booking.child : copy.booking.children} · <strong>{money(b.amount_fils, locale)}</strong></p>
          {action && <p className="request-action">{action}</p>}
          {deadline && <p>{b.state === "PAYMENT_CHECKING" ? copy.booking.reviewDeadline : copy.booking.deadline} · {dateTime(deadline, locale)}</p>}
        </article>;
      })}
    </div>
  );
}
export function BookingTable({
  items,
  role,
  locale = "en",
}: {
  items: Booking[];
  role: "partner" | "admin";
  locale?: Locale;
}) {
  const ar = locale === "ar";
  const headers = ar
    ? [
        "النشاط",
        "الموعد (دبي)",
        "المشاركون",
        "الإجمالي",
        "الموعد النهائي (دبي)",
        "الحالة والإجراء التالي",
        "مراجعة",
      ]
    : [
        "Activity",
        "Session (Dubai)",
        "Participants",
        "Total",
        "Due (Dubai)",
        "Status & next action",
        "Review",
      ];
  return (
    <div className="panel row-scroll">
      <table className="data-table">
        <thead>
          <tr>
            {headers.map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((b) => {
            const deadline = bookingDeadline(b);
            const actionText = operatorBookingAction(locale, b.state, role);
            return (
              <tr key={b.id}>
                <td>
                  <strong>{b.snapshot.title}</strong>
                  <p className="fine-print">{b.snapshot.provider}</p>
                </td>
                <td>{dateTime(b.snapshot.startsAt, locale)}</td>
                <td>{b.quantity}</td>
                <td>{money(b.amount_fils, locale)}</td>
                <td>
                  {deadline ? (
                    dateTime(deadline, locale)
                  ) : (
                    <span className="fine-print">
                      {ar ? "لا يوجد موعد نهائي" : "No deadline"}
                    </span>
                  )}
                </td>
                <td>
                  <span className="badge aqua">{stateLabel(b.state, locale)}</span>
                  <p className="fine-print">{actionText}</p>
                </td>
                <td>
                  <Link
                    className="btn outline small"
                    href={`/${role}/bookings/${b.id}`}
                  >
                    {ar ? "عرض الطلب" : "View request"}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export async function FamilyScreen() {
  const { locale } = await serverDictionary();
  const copy = parentCopy[locale];
  const { actor, token } = await requireIdentity("/parent");
  const [bookings, children] = await Promise.all([
    backend<Page<Booking>>("/bookings?scope=parent&pageSize=3", token),
    backend<Page<Child>>("/children?pageSize=3", token),
  ]);
  return (
    <Shell actor={actor}>
      <section className="family-banner">
        <div>
          <h1>{copy.family.title}</h1>
          <p>{copy.family.note}</p>
        </div>
        <Image
          src="/activities/movement.jpg"
          alt=""
          width={1024}
          height={600}
        />
      </section>
      <div className="section-heading section-gap">
        <h2>{copy.family.recentRequests}</h2>
        <Link className="text-link" href="/parent/bookings">
          {locale === "ar"
            ? `${copy.family.viewAll} (${bookings.total}) ←`
            : `${copy.family.viewAll} (${bookings.total}) →`}
        </Link>
      </div>
      <div className="section-gap">
        {bookings.total ? (
          <BookingCards items={bookings.items} locale={locale} copy={copy} />
        ) : (
          <Empty
            title={copy.family.emptyRequestsTitle}
            note={copy.family.emptyRequestsNote}
          >
            <Link className="btn" href="/parent/activities">
              {copy.family.findActivity}
            </Link>
          </Empty>
        )}
      </div>
      <div className="family-grid">
        <section className="panel">
          <div className="section-heading">
            <h2>{copy.family.yourChildren}</h2>
            <Link className="text-link" href="/parent/profile">
              {copy.family.manage} ({children.total})
            </Link>
          </div>
          {children.items.map((c) => (
            <div className="child-row" key={c.id}>
              <span className="avatar">{c.first_name[0]}</span>
              <b>{c.first_name}</b>
            </div>
          ))}
          {!children.total && (
            <p className="record-meta">
              {copy.family.addChildPrompt}
            </p>
          )}
        </section>
        <section className="panel">
          <h2>{copy.family.savedTitle}</h2>
          <p className="record-meta">
            {copy.family.savedNote}
          </p>
          <Link className="text-link" href="/parent/saved">
            {locale === "ar" ? `${copy.family.viewSaved} ←` : `${copy.family.viewSaved} →`}
          </Link>
        </section>
      </div>
    </Shell>
  );
}
export async function BookingsScreen({
  searchParams,
  role = "parent",
}: {
  searchParams: Search;
  role?: "parent" | "partner" | "admin";
}) {
  const { locale } = await serverDictionary();
  const copy = parentCopy[locale];
  const path = role === "partner" ? "/partner" : `/${role}/bookings`,
    { actor, token } = await requireIdentity(
      path,
      role === "parent"
        ? undefined
        : role === "admin"
          ? "superadmin"
          : "partner",
    );
  const query = await pageQuery(searchParams, ["state", "sort"]);
  const sort = query.sort ?? (role === "parent" ? "recent" : "due");
  const data = await backend<Page<Booking>>(
    `/bookings?${new URLSearchParams({ ...query, sort, scope: role === "admin" ? "all" : role })}`,
    token,
  );
  return (
    <Shell actor={actor} role={role}>
      <Title
        title={
          role === "parent"
            ? copy.booking.myBookings
            : role === "partner"
              ? locale === "ar" ? "طلبات الأنشطة" : "Activity requests"
              : locale === "ar" ? "جميع الحجوزات" : "All bookings"
        }
        note={
          role === "parent"
            ? copy.booking.progressNote
            : locale === "ar"
              ? "راجع الطلبات والردود وتقدم الحجز."
              : "Review requests, responses and booking progress."
        }
      />
      <BookingStatusFilter key={query.state ?? ""} path={path} query={query} locale={locale} />
      {data.items.length ? (
        role === "parent" ? (
          <BookingCards items={data.items} locale={locale} copy={copy} />
        ) : (
          <>
            <div className="queue-desktop"><BookingTable items={data.items} role={role} locale={locale} /></div>
            <div className="queue-phone"><BookingCards items={data.items} role={role} locale={locale} copy={copy} /></div>
          </>
        )
      ) : (
        <Empty
          title={query.state ? (locale === "ar" ? "لا توجد طلبات بهذه الحالة" : "No requests with this status") : copy.booking.emptyTitle}
          note={
            role === "parent"
              ? copy.booking.emptyNote
              : locale === "ar"
                ? "ستظهر طلبات الحجز الجديدة هنا."
                : "New booking requests will appear here."
          }
        />
      )}
      <Pager data={data} query={query} base={path} />
    </Shell>
  );
}
export async function BookingDetailScreen({
  id,
  role = "parent",
}: {
  id: string;
  role?: "parent" | "partner" | "admin";
}) {
  const { locale } = await serverDictionary();
  const copy = parentCopy[locale];
  const { actor, token } = await requireIdentity(
    `/${role}/bookings/${id}`,
    role === "parent" ? undefined : role === "admin" ? "superadmin" : "partner",
  );
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const b = await backend<Booking>(`/bookings/${id}`, token);
  if (role === "parent" && b.parent_id !== actor.id) notFound();
  const [availableChildren, availableSessions, currentActivity, alternatives] = await Promise.all([
    role === "parent" && b.state === "REQUESTED"
      ? backend<Page<Child>>("/children?page=1&pageSize=100", token).then((page) => page.items)
      : Promise.resolve([] as Child[]),
    role !== "parent" && ["REQUESTED", "OFFER_PENDING"].includes(b.state)
      ? backend<Page<Session>>(`/activities/${b.activity_id}/sessions?page=1&pageSize=100`, token).then((page) => page.items)
      : Promise.resolve([] as Session[]),
    role === "parent" && b.state === "REQUESTED"
      ? backend<Activity>(`/activities/${b.activity_id}`, token).catch(() => null)
      : Promise.resolve(null),
    role === "parent" && ["DECLINED", "EXPIRED", "CANCELLED"].includes(b.state)
      ? backend<RecommendationResponse & { trigger?: "declined_booking" | "expired_booking" | "cancelled_by_provider" }>(`/bookings/${b.id}/alternatives?limit=6`, token).catch(() => null)
      : Promise.resolve(null),
  ]);
  const status = await backend<{ financeEnabled: boolean; stripeTestEnabled?: boolean }>("/status");
  const statusText = bookingStatusCopy(locale, b.state);
  const deadline = bookingDeadline(b);
  const stepIndex =
    b.state === "CONFIRMED"
      ? 3
      : ["PAYMENT_DUE", "PAYMENT_CHECKING"].includes(b.state)
        ? 2
        : b.state === "OFFER_PENDING"
          ? 1
          : b.state === "REQUESTED"
            ? 0
            : -1;
  const timelineSteps = locale === "ar"
    ? ["تم إرسال الطلب", "مراجعة المزوّد", "الدفع والتحقق", "مؤكد"]
    : ["Requested", "Provider review", "Payment", "Confirmed"];
  return (
    <Shell actor={actor} role={role}>
      <Link
        className="text-link"
        href={role === "partner" ? "/partner" : `/${role}/bookings`}
      >
        {locale === "ar"
          ? `→ ${role === "parent" ? copy.booking.allRequests : "جميع الطلبات"}`
          : `← ${role === "parent" ? copy.booking.allRequests : "All requests"}`}
      </Link>
      <Title title={b.snapshot.title} note={b.snapshot.provider} />
      <div className="detail-grid request-detail">
        <section className="record-card">
          <span
            className={`badge ${
              b.state === "CONFIRMED"
                ? "green"
                : ["REQUESTED", "PAYMENT_DUE"].includes(b.state)
                  ? "orange"
                  : ["DECLINED", "EXPIRED", "CANCELLED"].includes(b.state)
                    ? "pink"
                    : "aqua"
            }`}
          >
            {stateLabel(b.state, locale)}
          </span>
          {stepIndex >= 0 && (
            <ol className="booking-timeline" aria-label={locale === "ar" ? "مراحل الحجز" : "Booking progress"}>
              {timelineSteps.map((label, idx) => (
                <li
                  key={label}
                  aria-current={idx === stepIndex ? "step" : undefined}
                  className={idx < stepIndex ? "done" : idx === stepIndex ? "current" : ""}
                >
                  <span>{idx + 1}</span>
                  <small>{label}</small>
                </li>
              ))}
            </ol>
          )}
          {role === "parent" ? (
            <dl className="status-summary">
              <div>
                <dt>{copy.booking.placeStatus}</dt>
                <dd>{statusText.place}</dd>
              </div>
              <div>
                <dt>{copy.booking.requiredAction}</dt>
                <dd>{statusText.action}</dd>
              </div>
              <div>
                <dt>{b.state === "PAYMENT_CHECKING" ? copy.booking.reviewDeadline : copy.booking.deadline}</dt>
                <dd>
                  {deadline
                    ? `${dateTime(deadline, locale)} · ${copy.booking.dubaiTime}`
                    : copy.booking.noDeadline}
                </dd>
              </div>
            </dl>
          ) : (
            <dl className="status-summary">
              <div>
                <dt>{locale === "ar" ? "الحالة" : "Status"}</dt>
                <dd>{stateLabel(b.state, locale)}</dd>
              </div>
              <div>
                <dt>{locale === "ar" ? "الإجراء التالي" : "Next action"}</dt>
                <dd>{operatorBookingAction(locale, b.state, role)}</dd>
              </div>
              <div>
                <dt>{locale === "ar" ? "الموعد النهائي" : "Deadline"}</dt>
                <dd>
                  {deadline
                    ? `${dateTime(deadline, locale)} · ${copy.booking.dubaiTime}`
                    : locale === "ar" ? "لا يوجد موعد نهائي" : "No deadline"}
                </dd>
              </div>
            </dl>
          )}
          <dl>
            <dt>{role === "parent" ? copy.booking.session : locale === "ar" ? "الموعد" : "Session"}</dt>
            <dd>{dateTime(b.snapshot.startsAt, locale)} ({copy.booking.dubaiTime})</dd>
            <dt>{role === "parent" ? (locale === "ar" ? "الأطفال" : "Children") : locale === "ar" ? "الأطفال" : "Children"}</dt>
            <dd>
              {b.snapshot.children.some((c) => Boolean(c.firstName))
                ? b.snapshot.children.map((c) => c.firstName).filter(Boolean).join(", ")
                : locale === "ar"
                  ? `${b.quantity} ${b.quantity === 1 ? "مشارك" : "مشاركين"} (الأسماء محجوبة وفق صلاحيتك)`
                  : `${b.quantity} ${b.quantity === 1 ? "participant" : "participants"} (names restricted)`}
            </dd>
            <dt>{role === "parent" ? copy.booking.total : locale === "ar" ? "الإجمالي" : "Total"}</dt>
            <dd>{money(b.amount_fils, locale)}</dd>
            <dt>{role === "parent" ? copy.booking.reference : locale === "ar" ? "مرجع الطلب" : "Request reference"}</dt>
            <dd>{displayReference("booking",b.id)}</dd>
          </dl>
          {b.guest_contact && (
            <dl>
              <dt>{locale === "ar" ? "بيانات تواصل الضيف" : "Guest contact"}</dt>
              <dd>{b.guest_contact.name} · <bdi>{b.guest_contact.email}</bdi></dd>
              <dt>{locale === "ar" ? "رقم تتبع الحجز" : "Guest booking ID"}</dt>
              <dd><bdi>{b.id}</bdi></dd>
            </dl>
          )}
          {role === "partner" && ["REQUESTED", "OFFER_PENDING"].includes(b.state) && (
            <section aria-label="Participant eligibility">
              <h3>Participants for this request</h3>
              <ul>
                {b.snapshot.children.map((child, index) => (
                  <li key={child.id ?? index}>
                    {child.firstName || `Participant ${index + 1}`} · {child.age == null ? "Age unavailable" : `Age ${child.age} at session`} · {child.eligible === true ? "Eligible" : child.eligible === false ? "Not eligible" : "Eligibility unavailable"}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {b.offer && b.state === "OFFER_PENDING" && (
            <div className="offer-note">
              <h3>{role === "parent" ? copy.booking.providerOffer : "Provider offer"} · {money(b.offer.amountFils, locale)}</h3>
              {role === "parent" && <dl>
                <dt>{locale === "ar" ? "الطلب الأصلي" : "Original request"}</dt>
                <dd>{b.snapshot.children.map((child) => child.firstName).join(", ")} · {dateTime(b.snapshot.startsAt, locale)} · {money(b.amount_fils, locale)}</dd>
                <dt>{locale === "ar" ? "العرض المقترح" : "Proposed offer"}</dt>
                <dd>{b.snapshot.children.filter((child) => child.id && b.offer?.childIds?.includes(child.id)).map((child) => child.firstName).join(", ")} · {dateTime(b.offer.startsAt ?? b.snapshot.startsAt, locale)} · {money(b.offer.amountFils, locale)}</dd>
              </dl>}
              <p>{b.offer.reason}</p>
              {b.offer.startsAt && (
                <p>
                  {role === "parent" ? copy.booking.session : "Offered session"}: {dateTime(b.offer.startsAt, locale)}
                </p>
              )}
              {b.offer.childIds?.length ? (
                <p>
                  {role === "parent" ? copy.booking.children : "Offered participants"}: {b.snapshot.children
                    .filter((child) => child.id && b.offer?.childIds?.includes(child.id))
                    .map((child) => child.firstName)
                    .join(", ")}
                </p>
              ) : null}
              <p className="fine-print">
                {role === "parent" ? copy.booking.expires : "Expires"} {dateTime(b.offer.expiresAt, locale)}
              </p>
            </div>
          )}
          {b.offer && ["PAYMENT_DUE", "PAYMENT_CHECKING", "CONFIRMED"].includes(b.state) && (
            <details className="policy-disclosure">
              <summary>{locale === "ar" ? "تفاصيل العرض المقبول" : "Accepted offer details"}</summary>
              <p>{b.offer.reason}</p>
              <p className="fine-print">{locale === "ar"
                ? "الموعد والأطفال والإجمالي المقبول مبينة أعلاه. لم تعد مهلة الرد على العرض سارية."
                : "The accepted session, children and total are shown above. The offer response deadline no longer applies."}</p>
            </details>
          )}
          <details className="policy-disclosure"><summary>{copy.booking.acceptedPolicy}</summary>
            <p className="record-meta details-policy">{b.snapshot.policy}</p>
          </details>
          {b.payments?.map((payment, i) => (
            <p className="notice" key={i}>
              {role === "parent" ? copy.booking.payment : locale === "ar" ? "الدفع" : "Payment"} ·{" "}
              {paymentStatusLabel(payment.status, locale)} ·{" "}
              {payment.reference.startsWith("STRIPE-TEST:")
                ? locale === "ar" ? "وضع اختبار Stripe" : "Stripe test mode"
                : payment.reference}
            </p>
          ))}
          {b.refunds?.map((refund, i) => (
            <p className="notice" key={i}>
              {role === "parent" ? copy.booking.refund : locale === "ar" ? "الاسترداد" : "Refund"} ·{" "}
              {refundStatusLabel(refund.status, locale)} · {money(refund.amount_fils, locale)}
            </p>
          ))}
        </section>
        <section className="panel">
          <h2>{role === "parent" ? copy.booking.nextSteps : "Next steps"}</h2>
          <p className="record-meta">
            {role === "parent" ? copy.booking.confirmedRule : "A request is confirmed only when its status says Confirmed."}
          </p>
          <BookingActions
            key={`${b.id}-${b.version}`}
            booking={b}
            actor={actor}
            mode={role}
            availableChildren={availableChildren}
            availableSessions={availableSessions}
            currentActivity={currentActivity}
            finance={status.financeEnabled}
            stripeTest={status.stripeTestEnabled}
            locale={locale}
            copy={role === "parent" ? copy.booking : undefined}
          />
          {role === "parent" && b.state === "CONFIRMED" && (
            <ReviewForm bookingId={b.id} locale={locale} />
          )}
          {role === "parent" && b.state === "PAYMENT_DUE" && (
            <StripeTestPayment bookingId={b.id} enabled={Boolean(status.stripeTestEnabled)} />
          )}
          {role === "partner" && (
            <BookingStaffAssignment providerId={b.provider_id} bookingId={b.id} />
          )}
        </section>
      </div>
      {role === "parent" && alternatives && (
        <RecommendedActivities
          items={alternatives.items}
          locale={locale}
          multiAgeMismatch={alternatives.multi_age_mismatch}
          trigger={
            b.state === "EXPIRED"
              ? "expired_booking"
              : b.state === "CANCELLED"
                ? "cancelled_by_provider"
                : "declined_booking"
          }
          heading={
            b.state === "EXPIRED"
              ? locale === "ar" ? "انتهت صلاحية الطلب — استكشف خيارات أخرى" : "Request expired — explore similar activities"
              : b.state === "CANCELLED"
                ? locale === "ar" ? "تم إلغاء الطلب من قبل المزوّد — استكشف بدائل" : "Cancelled by provider — explore alternatives"
                : locale === "ar" ? "استكشف أنشطة مشابهة" : "Explore similar activities"
          }
        />
      )}
    </Shell>
  );
}
export async function ProfilesScreen({
  searchParams,
}: {
  searchParams: Search;
}) {
  const { locale } = await serverDictionary();
  const { actor, token } = await requireIdentity("/parent/profile"),
    query = await pageQuery(searchParams),
    [data, preferences] = await Promise.all([
      backend<Page<Child>>(`/children?${new URLSearchParams(query)}`, token),
      backend<ParentPreferences>("/preferences", token).catch(() => ({
        preferred_area: null,
        preferred_categories: [],
        email_recommendations_opt_in: false,
        push_recommendations_opt_in: false,
        updated_at: null,
      })),
    ]);
  return (
    <Shell actor={actor}>
      <Title
        title={locale === "ar" ? "الأطفال والحساب" : "Children & account"}
        note={locale === "ar" ? "معلومات بسيطة تساعدنا في اقتراح الأنشطة المناسبة." : "A little information helps us find the right fit."}
        action={
          <Link className="btn outline small" href="/parent">
            {locale === "ar" ? "نظرة عامة على العائلة" : "Family Overview"}
          </Link>
        }
      />
      <section className="section-gap">
        <h2>{locale === "ar" ? "الأطفال" : "Your children"} ({data.total})</h2>
        <details className="panel profile-editor" open={data.total === 0}>
          <summary>{locale === "ar" ? "إضافة طفل" : "Add a child"}</summary>
          <ChildEditor locale={locale} />
        </details>
        <div className="card-grid section-gap">
          {data.items.map((child) => (
            <article className="record-card" key={child.id}>
              <h3>{child.first_name}</h3>
              <p className="record-meta">
                {child.birth_date && child.surname && child.area
                  ? `${locale === "ar" ? "تاريخ الميلاد محفوظ" : "Birth date provided"} · ${child.area}`
                  : locale === "ar"
                    ? "يرجى إكمال اسم العائلة وتاريخ الميلاد والمنطقة"
                    : "Complete surname, birth date and home area"}
              </p>
              <details>
                <summary>{locale === "ar" ? "تعديل الملف" : "Edit profile"}</summary>
                <ChildEditor key={JSON.stringify(child)} child={child} locale={locale} />
              </details>
            </article>
          ))}
        </div>
        <Pager data={data} query={query} base="/parent/profile" />
      </section>
      <details className="panel profile-editor">
        <summary>{locale === "ar" ? "تفضيلات الاقتراحات" : "Activity preferences"}</summary>
        <PreferencesPanel initial={preferences} locale={locale} />
      </details>
      <details className="panel profile-editor">
        <summary>{locale === "ar" ? "تفاصيل الحساب" : "Account details"}</summary>
        <p>{actor.email}</p>
        <Link className="text-link" href="/account/security">{locale === "ar" ? "أمان الحساب" : "Account security"}</Link>
        <Link className="text-link" href="/reset-password">{locale === "ar" ? "تغيير كلمة المرور" : "Change password"}</Link>
        <p className="fine-print">{locale === "ar" ? "معرّف الحساب لصلاحيات فريق الشريك" : "Account ID for partner staff access"}</p>
        <p className="wrap-id">{actor.id}</p>
      </details>
      <details className="panel profile-editor">
        <summary>{locale === "ar" ? "طلب حذف الحساب" : "Request account deletion"}</summary>
        <div className="section-gap">
          <AccountDeletionForm locale={locale} />
        </div>
      </details>
    </Shell>
  );
}
export async function SavedScreen({ searchParams }: { searchParams: Search }) {
  const { locale } = await serverDictionary();
  const copy = parentCopy[locale];
  const { actor, token } = await requireIdentity("/parent/saved"),
    query = await pageQuery(searchParams),
    data = await backend<Page<Activity>>(
      `/saved?${new URLSearchParams(query)}`,
      token,
    );
  return (
    <Shell actor={actor}>
      <Title
        title={copy.family.savedTitle}
      />
      {data.items.length ? (
        <ActivityCards items={data.items} locale={locale} copy={copy} saved />
      ) : (
        <Empty
          title={locale === "ar" ? "لا توجد أنشطة محفوظة بعد" : "No saved activities yet"}
          note={locale === "ar" ? "اضغط على القلب أثناء تصفح الأنشطة لحفظها هنا." : "Tap the heart on an activity to keep it here."}
        >
          <Link className="btn" href="/parent/activities">
            {copy.exploreActivities}
          </Link>
        </Empty>
      )}
      <Pager data={data} query={query} base="/parent/saved" />
    </Shell>
  );
}
export async function OrganizationsScreen({
  searchParams,
  apply = false,
  admin = false,
}: {
  searchParams: Search;
  apply?: boolean;
  admin?: boolean;
}) {
  const path = admin
      ? "/admin/partners"
      : apply
        ? "/partner/apply"
        : "/partner/organizations",
    [{ actor, token }, { locale }, query] = await Promise.all([
      requireIdentity(path, admin ? "superadmin" : undefined),
      serverDictionary(),
      pageQuery(searchParams, ["status", "owned"], {
        status: ["pending", "approved", "rejected", "suspended"],
      }),
    ]),
    [data, plansPage] = await Promise.all([
      backend<Page<Provider>>(
        `/providers?${new URLSearchParams(query)}`,
        token,
      ),
      apply
        ? backend<{ items: SubscriptionPlan[] }>("/subscription-plans").catch(() => ({
            items: [] as SubscriptionPlan[],
          }))
        : Promise.resolve({ items: [] as SubscriptionPlan[] }),
    ]);
  const ar = locale === "ar";
  return (
    <Shell
      actor={actor}
      role={
        admin ? "admin" : actor.roles.includes("partner") ? "partner" : "parent"
      }
    >
      <Title
        title={
          admin
            ? "Provider reviews"
            : apply
              ? ar ? "كن شريكاً مع 360 كيدز" : "Become a 360 Kids partner"
              : ar ? "مؤسساتك" : "Your organizations"
        }
        note={
          admin
            ? "Review business registration details and the selected package snapshot before approving."
            : ar
              ? "أضف أنشطتك وقدّمها للعائلات في دبي."
              : "Bring more possibilities to families in Dubai."
        }
      />
      {apply && (
        data.items.some((p) => p.status === "pending") ? (
          <section className="panel stack">
            <p className="notice" role="status">
              {ar
                ? "لديك طلب شراكة قيد المراجعة حالياً. راجع حالته أدناه قبل تقديم طلب جديد."
                : "You already have a partner application under review below. Wait for our decision before submitting another."}
            </p>
            <details>
              <summary>{ar ? "تقديم طلب لمؤسسة إضافية" : "Apply for an additional organization"}</summary>
              <div className="section-gap">
                <ProviderApplication plans={plansPage.items} locale={locale} />
              </div>
            </details>
          </section>
        ) : (
          <section className="panel">
            <ProviderApplication plans={plansPage.items} locale={locale} />
          </section>
        )
      )}
      <div className="card-grid section-gap">
        {data.items.map((provider) => {
          const snap = provider.selected_plan_snapshot;
          return (
            <article className="record-card" key={provider.id}>
              <div className="section-heading">
                <h3>{provider.name}</h3>
                <span className="badge aqua">{provider.status}</span>
              </div>
              <p className="record-meta">{provider.description}</p>
              {(provider.legal_name ||
                provider.trade_license_number ||
                provider.contact_name ||
                provider.business_email ||
                provider.business_phone ||
                provider.area) && (
                <dl className="record-meta" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "4px" }}>
                  {provider.legal_name && (
                    <div>
                      <strong>{ar ? "الاسم القانوني:" : "Legal name:"}</strong> {provider.legal_name}
                    </div>
                  )}
                  {provider.trade_license_number && (
                    <div>
                      <strong>{ar ? "الرخصة التجارية:" : "Trade license:"}</strong> {provider.trade_license_number}
                    </div>
                  )}
                  {provider.contact_name && (
                    <div>
                      <strong>{ar ? "جهة الاتصال:" : "Contact:"}</strong> {provider.contact_name}
                    </div>
                  )}
                  {provider.business_email && (
                    <div>
                      <strong>{ar ? "البريد الإلكتروني:" : "Email:"}</strong> {provider.business_email}
                    </div>
                  )}
                  {provider.business_phone && (
                    <div>
                      <strong>{ar ? "الهاتف:" : "Phone:"}</strong> {provider.business_phone}
                    </div>
                  )}
                  {provider.area && (
                    <div>
                      <strong>{ar ? "المنطقة:" : "Area:"}</strong> {provider.area}
                      {provider.address ? ` · ${provider.address}` : ""}
                    </div>
                  )}
                  {provider.website_url && (
                    <div>
                      <strong>{ar ? "الموقع:" : "Website:"}</strong>{" "}
                      <a className="text-link" href={provider.website_url} target="_blank" rel="noopener noreferrer">
                        {provider.website_url}
                      </a>
                    </div>
                  )}
                  {provider.categories && provider.categories.length > 0 && (
                    <div>
                      <strong>{ar ? "الفئات:" : "Categories:"}</strong> {provider.categories.join(", ")}
                    </div>
                  )}
                </dl>
              )}
              {snap ? (
                <div className="notice" role="region" aria-label={ar ? "الباقة المختارة" : "Selected package"}>
                  <p>
                    <strong>{snap.name}</strong> ({snap.code} · v{snap.version})
                  </p>
                  <p className="fine-print">
                    {ar
                      ? `الأساسي: ${money(snap.annualPriceFils, locale)} · الضريبة (${(snap.taxBps / 100).toFixed(2)}%): ${money(snap.taxFils, locale)} · الإجمالي: ${money(snap.totalFils, locale)}`
                      : `Base: ${money(snap.annualPriceFils, locale)} · Tax (${(snap.taxBps / 100).toFixed(2)}%): ${money(snap.taxFils, locale)} · Total: ${money(snap.totalFils, locale)}`}
                  </p>
                  <p className="fine-print">
                    {ar
                      ? `المدة: ${snap.termMonths} شهراً · ${snap.promotionSlots} خانات ترويجية متزامنة`
                      : `${snap.termMonths}-month term · ${snap.promotionSlots} concurrent promotion ${snap.promotionSlots === 1 ? "slot" : "slots"}`}
                  </p>
                </div>
              ) : (
                <p className="fine-print">
                  {ar
                    ? "لم يتم اختيار باقة عند التقديم."
                    : "No package snapshot recorded with this application."}
                </p>
              )}
              {provider.review_reason && (
                <p className={provider.status === "rejected" || provider.status === "suspended" ? "notice error" : "notice"}>
                  <strong>{ar ? "ملاحظة المراجعة:" : "Review note:"}</strong> {provider.review_reason}
                </p>
              )}
              {admin && (
                <div className="stack">
                  <details>
                    <summary>Review application</summary>
                    <ProviderReview provider={provider} />
                  </details>
                  {provider.status === "approved" && provider.selected_plan_id && (
                    <Link
                      className="btn outline small"
                      href="/admin/operations?resource=subscription-invoices"
                    >
                      Issue subscription invoice →
                    </Link>
                  )}
                </div>
              )}
              {!admin && provider.status === "pending" && (
                <p className="notice">
                  {ar
                    ? "الطلب قيد المراجعة. ستتوفر أدوات الشريك بعد موافقة الإدارة."
                    : "Application pending review. Operational partner tools unlock after admin approval."}
                </p>
              )}
              {!admin && provider.status === "rejected" && (
                <p className="notice error">
                  {ar
                    ? "لم تتم الموافقة على هذا الطلب. راجع الملاحظة أعلاه أو تواصل مع الدعم."
                    : "This application was not approved. Review the details above or contact support."}
                </p>
              )}
              {!admin && provider.status === "approved" && (
                <div className="card-actions">
                  <Link className="btn outline small" href="/partner">
                    {ar ? "فتح الطلبات ←" : "Open requests →"}
                  </Link>
                  <Link className="btn small" href="/partner/team">
                    {ar ? "إدارة الفريق والفروع ←" : "Manage team & branches →"}
                  </Link>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {!data.total && (
        <Empty
          title={ar ? "لا توجد مؤسسات بعد" : "No organizations yet"}
          note={
            admin
              ? "New partner applications will appear here."
              : ar
                ? "أرسل طلباً لإضافة أنشطتك إلى 360 كيدز."
                : "Submit an application to bring your activities to 360 Kids."
          }
        />
      )}
      <Pager data={data} query={query} base={path} />
    </Shell>
  );
}
export async function ProgramsScreen({
  searchParams,
  admin = false,
}: {
  searchParams: Search;
  admin?: boolean;
}) {
  const role = admin ? "admin" : "partner",
    path = `/${role}/programs`,
    [{ actor, token }, { locale }, query] = await Promise.all([
      requireIdentity(path, admin ? "superadmin" : "partner"),
      serverDictionary(),
      pageQuery(searchParams),
    ]);
  const [data, providers] = await Promise.all([
    backend<Page<Activity>>(
      `/managed-activities?${new URLSearchParams(query)}`,
      token,
    ),
    backend<Page<Provider>>("/providers?status=approved&pageSize=20", token),
  ]);
  return (
    <Shell actor={actor} role={role}>
      <Title
        title={admin ? "Activity catalogue" : "Your listings"}
        note={
          admin
            ? "Create activities and review drafts for publication."
            : "Submit listings for platform review and request corrections."
        }
        action={
          <a className="btn" href="#create-activity">
            Create activity
          </a>
        }
      />
      <section id="create-activity" className="panel stack">
        <h2>Create an activity</h2>
        <ActivityForm providers={providers} admin={admin} locale={locale} />
      </section>
      <div className="card-grid section-gap">
        {data.items.map((activity) => (
          <article className="record-card" key={activity.id} id={`listing-${activity.id}`}>
            <div className="section-heading">
              <h3>{activity.title}</h3>
              <span className="badge aqua">
                {activity.published ? "Published" : "Draft · awaiting review"}
              </span>
            </div>
            <p className="record-meta">
              {activity.provider_name} · {activity.area} · Ages{" "}
              {activity.min_age}–{activity.max_age} ·{" "}
              {money(activity.price_fils)}
            </p>
            <details className="listing-tools">
              <summary>{admin && !activity.published ? "Review listing" : "Manage listing"}</summary>
              <div className="stack">
                <p className="record-meta">{activity.description}</p>
                <h4>Cancellation policy</h4>
                <p className="details-policy">{activity.policy}</p>
                <details>
                  <summary>
                    {admin ? "Edit activity & sessions" : "Add sessions"}
                  </summary>
                  <CatalogueEditor
                    key={`${activity.id}-${activity.version}`}
                    activity={activity}
                    allowDetailsEdit={admin}
                  />
                </details>
                <details>
                  <summary>
                    {admin ? "Publication decision" : "Request a correction"}
                  </summary>
                  {admin ? (
                    <Publication activity={activity} />
                  ) : (
                    <CorrectionForm activity={activity} />
                  )}
                </details>
              </div>
            </details>
          </article>
        ))}
      </div>
      {!data.total && (
        <Empty
          title="Let’s create new possibilities"
          note="Create your first activity using the form above."
        />
      )}
      <Pager data={data} query={query} base={path} />
    </Shell>
  );
}
export async function AdminScreen() {
  const { actor, token } = await requireIdentity("/admin", "superadmin");
  if (!actor.roles.includes("superadmin")) redirect(operatorHome(actor));
  const data = await backend<Operations>("/admin/operations", token);
  return (
    <Shell actor={actor} role="admin">
      <Title
        title="Platform overview"
        note="A clear view of what needs your attention."
      />
      <div className="metric-grid review-queues">
        {[
          [
            data.counts.pending_providers,
            "Provider applications",
            "/admin/partners?status=pending",
          ],
          [data.counts.draft_activities, "Activity drafts", "/admin/programs"],
          [data.counts.open_requests, "Open requests", "/admin/bookings?state=REQUESTED"],
          [
            data.counts.pending_refunds,
            "Pending refunds",
            "/admin/operations?resource=refunds",
          ],
        ].filter(([, , href]) => canUseAdminPath(actor,String(href))).map(([value, label, href]) => (
          <Link className="panel" key={label} href={String(href)}>
            <strong>{value}</strong>
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <section className="panel">
        <h2>Platform settings & operations</h2>
        <p className="record-meta">
          Payment workflow: {data.financeEnabled ? "Enabled" : "Not enabled"}
        </p>
        <div className="card-actions section-gap">
          {[
            ["/admin/support", "Support cases →"],
            ["/admin/contact-submissions", "Contact messages →"],
            ["/admin/content", "Content pages →"],
            ["/admin/operations", "Audit & operations →"],
          ]
            .filter(([href]) => canUseAdminPath(actor, href))
            .map(([href, label]) => (
              <Link className="btn outline small" key={href} href={href}>
                {label}
              </Link>
            ))}
        </div>
      </section>
    </Shell>
  );
}
