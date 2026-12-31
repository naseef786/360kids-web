import Link from "next/link";
import { redirect } from "next/navigation";
import { operationsResources, hasCapability } from "@/lib/permissions";
import { StepUpNotice } from "@/components/step-up-notice";
import { requireIdentity, backend } from "@/lib/server-api";
import { pageQuery, type Search } from "@/lib/page-query";
import type { Page, Provider, SubscriptionPlan } from "@/lib/types";
import { Shell, Title, Pager, Empty } from "@/components/shell";
import { displayReference } from "@/lib/display-reference";
import { dateTime } from "@/lib/types";
import { CorrectionReview } from "@/components/catalogue-editor";
import {
  ExceptionResolution,
  RefundCompletion,
  ReviewModeration,
  SettlementExecute,
  SettlementPrepare,
  SubscriptionInvoiceForm,
  SubscriptionInvoiceVerify,
  SubscriptionPlanForm,
} from "@/components/operations";
type RecordRow = {
  id: string;
  provider_id?: string;
  booking_id?: string;
  payment_id?: string;
  batch_date?: string;
  total_fils?: number;
  execution_reference?: string;
  code?: string;
  version?: number;
  plan_version?: number;
  tax_bps?: number;
  annual_price_fils?: number;
  promotion_slots?: number;
  published?: boolean;
  plan_name?: string;
  plan_snapshot?: {
    code: string;
    name: string;
    version: number;
    annualPriceFils: number;
    taxBps: number;
    taxFils: number;
    totalFils: number;
    promotionSlots: number;
  } | null;
  due_at?: string;
  reason?: string;
  resolution_outcome?: string;
  resolution_notes?: string;
  activity_title?: string;
  rating?: number;
  comment?: string;
  moderation_reason?: string;
  action?: string;
  created_at?: string;
  message?: string;
  title?: string;
  provider_name?: string;
  status?: string;
  amount_fils?: number;
  name?: string;
  template?: string;
  details?: Record<string, unknown>;
  reference?: string;
  plan?: string;
  expires_at?: string;
};
export default async function PageScreen({
  searchParams,
}: {
  searchParams: Search;
}) {
  const { actor, token } = await requireIdentity(
      "/admin/operations",
      "superadmin",
    ),
    query = await pageQuery(searchParams,["resource"]),
    resources = operationsResources(actor),
    resource = resources.includes(query.resource)
      ? query.resource
      : resources[0];
  if (query.resource && !resources.includes(query.resource)) redirect("/access-denied");
  const { resource: unused, ...paging } = query;
  void unused;
  const [data, operations, approvedProviders, publishedPlans] = await Promise.all([
    backend<Page<RecordRow>>(
      `/admin/lists/${resource}?${new URLSearchParams(paging)}`,
      token,
    ),
    backend<{ financeEnabled: boolean }>("/status"),
    resource === "subscription-invoices"
      ? backend<Page<Provider>>("/providers?status=approved&pageSize=100", token).catch(() => ({
          items: [] as Provider[],
        }))
      : Promise.resolve({ items: [] as Provider[] }),
    resource === "subscription-invoices"
      ? backend<{ items: SubscriptionPlan[] }>("/subscription-plans").catch(() => ({
          items: [] as SubscriptionPlan[],
        }))
      : Promise.resolve({ items: [] as SubscriptionPlan[] }),
  ]);
  return (
    <Shell actor={actor} role="admin">
      <Title
        title="Operations"
        note="Review corrections, audit history and development operations."
      />
      <nav className="status-tabs" aria-label="Operations sections">
        {resources.map((r) => (
          <Link
            key={r}
            aria-current={r === resource ? "page" : undefined}
            href={`/admin/operations?resource=${r}`}
          >
            {r === "payment-exceptions"
              ? "Payment exceptions"
              : r === "subscription-plans"
                ? "Plans"
                : r === "subscription-invoices"
                  ? "Invoices"
                  : r[0].toUpperCase() + r.slice(1)}
          </Link>
        ))}
      </nav>
      {resource === "subscription-plans" &&
        hasCapability(actor, "payments.verify") &&
        (actor.assuranceLevel === "aal2" ? (
          <details className="panel section-gap">
            <summary>Configure subscription plan</summary>
            <div className="section-gap">
              <SubscriptionPlanForm />
            </div>
          </details>
        ) : (
          <StepUpNotice next="/admin/operations?resource=subscription-plans" />
        ))}
      {resource === "subscription-invoices" &&
        hasCapability(actor, "payments.verify") &&
        (actor.assuranceLevel === "aal2" ? (
          <details className="panel section-gap">
            <summary>Issue annual subscription invoice</summary>
            <div className="section-gap">
              <SubscriptionInvoiceForm
                providers={approvedProviders.items.map((p) => ({
                  id: p.id,
                  name: p.name,
                  selected_plan_id: p.selected_plan_id,
                  selected_plan_name: p.selected_plan_snapshot?.name ?? null,
                }))}
                plans={publishedPlans.items.map((pl) => ({
                  id: pl.id,
                  name: pl.name,
                  code: pl.code,
                  version: pl.version,
                  total_fils: pl.total_fils,
                }))}
              />
            </div>
          </details>
        ) : (
          <StepUpNotice next="/admin/operations?resource=subscription-invoices" />
        ))}
      {resource === "settlements" &&
        hasCapability(actor, "payments.verify") &&
        (actor.assuranceLevel === "aal2" ? (
          <details className="panel section-gap">
            <summary>Prepare weekly settlement batch</summary>
            <div className="section-gap">
              <SettlementPrepare />
            </div>
          </details>
        ) : (
          <StepUpNotice next="/admin/operations?resource=settlements" />
        ))}
      <div className="stack section-gap">
        {data.items.map((row) => (
          <article className="record-card" key={row.id ?? row.provider_id}>
            <h3>
              {row.title ??
                row.activity_title ??
                (row.action ? row.action.replace(/[._]/g, " ") : undefined) ??
                row.name ??
                row.plan_name ??
                row.plan ??
                (row.batch_date ? `Settlement batch · ${row.batch_date}` : undefined) ??
                (resource === "payment-exceptions" ? "Payment review exception" : "Refund")}
            </h3>
            {row.status && <span className="badge aqua">{row.status}</span>}
            {row.published !== undefined && (
              <span className="badge aqua">{row.published ? "published" : "draft"}</span>
            )}
            {row.plan_snapshot ? (
              <p className="record-meta">
                {row.plan_snapshot.code} · v{row.plan_snapshot.version} · AED{" "}
                {(row.plan_snapshot.annualPriceFils / 100).toFixed(2)} / year · Tax{" "}
                {(row.plan_snapshot.taxBps / 100).toFixed(2)}% (incl. AED{" "}
                {(row.plan_snapshot.totalFils / 100).toFixed(2)}) ·{" "}
                {row.plan_snapshot.promotionSlots} promotion slots
              </p>
            ) : row.annual_price_fils !== undefined && row.annual_price_fils !== null && (
              <p className="record-meta">
                {row.code ? `${row.code} · ` : ""}
                {row.version !== undefined ? `v${row.version} · ` : row.plan_version !== undefined ? `v${row.plan_version} · ` : ""}
                AED {(row.annual_price_fils / 100).toFixed(2)} / year
                {row.tax_bps !== undefined && row.tax_bps !== null
                  ? ` · Tax ${(row.tax_bps / 100).toFixed(2)}% (incl. AED ${((row.annual_price_fils + Math.round((row.annual_price_fils * row.tax_bps) / 10000)) / 100).toFixed(2)})`
                  : ""}
                {" · "}
                {row.promotion_slots ?? 0} promotion slots
              </p>
            )}
            {row.due_at && (
              <p className="record-meta">Due: {dateTime(row.due_at, "en")} (Dubai)</p>
            )}
            {row.total_fils !== undefined && (
              <p className="record-meta">Total payable: AED {(row.total_fils / 100).toFixed(2)}</p>
            )}
            {row.execution_reference && (
              <p className="record-meta">Execution ref: {row.execution_reference}</p>
            )}
            {row.rating !== undefined && (
              <p className="record-meta">Rating: {row.rating} / 5</p>
            )}
            {row.comment && <p className="record-meta">{row.comment}</p>}
            {row.moderation_reason && (
              <p className="record-meta">Decision note: {row.moderation_reason}</p>
            )}
            {row.reason && (
              <p className="record-meta">
                Reason: {row.reason === "review_expired" ? "Payment review window expired" : row.reason}
              </p>
            )}
            {row.resolution_outcome && (
              <p className="record-meta">
                Resolution: {row.resolution_outcome}
                {row.resolution_notes ? ` · ${row.resolution_notes}` : ""}
              </p>
            )}
            {row.booking_id && (
              <p className="record-meta">
                Booking: {displayReference("booking", row.booking_id)}
                {hasCapability(actor, "bookings.read") ? (
                  <>
                    {" · "}
                    <Link className="text-link" href={`/admin/bookings/${row.booking_id}`}>
                      Open booking
                    </Link>
                  </>
                ) : null}
              </p>
            )}
            {row.provider_name && (
              <p className="record-meta">{row.provider_name}</p>
            )}
            {row.message && <p className="record-meta">{row.message}</p>}
            {row.created_at && <p className="record-meta">{dateTime(row.created_at, "en")} (Dubai)</p>}
            {row.amount_fils !== undefined && (
              <p className="record-meta">
                AED {(row.amount_fils / 100).toFixed(2)}
              </p>
            )}
            {row.details && (
              <details>
                <summary>Technical details</summary>
                <p className="record-meta wrap-id">
                  {JSON.stringify(row.details)}
                </p>
              </details>
            )}
            {resource === "corrections" && row.status === "pending" && (
              <details>
                <summary>Review correction</summary>
                <CorrectionReview id={row.id} />
              </details>
            )}
            {resource === "reviews" && row.status === "pending" && (
              <details>
                <summary>Moderate review</summary>
                <ReviewModeration id={row.id} />
              </details>
            )}
            {resource === "payment-exceptions" &&
              row.status === "open" &&
              (hasCapability(actor, "payments.verify") ? (
                actor.assuranceLevel === "aal2" ? (
                  <details>
                    <summary>Resolve exception</summary>
                    <ExceptionResolution id={row.id} />
                  </details>
                ) : (
                  <StepUpNotice next="/admin/operations?resource=payment-exceptions" />
                )
              ) : (
                <p className="notice">Payment verification capability required to resolve.</p>
              ))}
            {resource === "subscription-invoices" &&
              row.status === "pending" &&
              hasCapability(actor, "payments.verify") &&
              actor.assuranceLevel === "aal2" && (
                <details>
                  <summary>Verify subscription payment</summary>
                  <SubscriptionInvoiceVerify id={row.id} />
                </details>
              )}
            {resource === "settlements" &&
              row.status === "prepared" &&
              hasCapability(actor, "payments.verify") &&
              actor.assuranceLevel === "aal2" && (
                <details>
                  <summary>Execute settlement batch</summary>
                  <SettlementExecute id={row.id} />
                </details>
              )}
            {resource === "refunds" &&
              row.status === "pending" &&
              (operations.financeEnabled && hasCapability(actor,"refunds.complete") ? (
                actor.assuranceLevel === "aal2" ? <RefundCompletion id={row.id} /> : <StepUpNotice next="/admin/operations?resource=refunds" />
              ) : (
                <p className="notice">
                  Finance completion is not enabled during development.
                </p>
              ))}
          </article>
        ))}
      </div>
      {!data.total && (
        <Empty
          title="Nothing to review here"
          note="New records will appear as the platform is used."
        />
      )}
      <Pager
        data={data}
        query={{ ...paging, resource }}
        base="/admin/operations"
      />
    </Shell>
  );
}
