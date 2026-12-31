"use client";
import { useState } from "react";
import { request } from "@/lib/client-api";
import { MutationForm } from "./mutations";
export function AdminTools({ resource }: { resource: string }) {
  const [preview, setPreview] = useState<unknown>(null);
  if (resource === "campaigns")
    return (
      <details className="panel">
        <summary>Create a campaign draft</summary>
        <div className="section-gap">
          <MutationForm
            label="Save draft"
            reset
            submit={(data) =>
              request("/admin/campaigns", "POST", {
                name: data.get("name"),
                template: data.get("template"),
                language: data.get("language"),
              })
            }
          >
            <label>
              Campaign name
              <input name="name" maxLength={200} required />
            </label>
            <label>
              Approved template name
              <input name="template" maxLength={200} required />
            </label>
            <label>
              Language
              <input
                name="language"
                defaultValue="en"
                minLength={2}
                maxLength={20}
                required
              />
            </label>
            <p className="fine-print">Saving a draft sends no messages.</p>
          </MutationForm>
        </div>
      </details>
    );
  return (
    <details className="panel">
      <summary>Validate a small contact batch</summary>
      <div className="section-gap">
        <MutationForm
          label="Validate or import"
          submit={async (data) => {
            const rows = JSON.parse(String(data.get("rows")));
            const result = await request("/admin/contacts/import", "POST", {
              rows,
              source: data.get("source"),
              commit: data.get("commit") === "on",
            });
            setPreview(result);
            return result;
          }}
        >
          <label>
            Source
            <input name="source" maxLength={200} required />
          </label>
          <label>
            Fictional contacts (JSON)
            <textarea
              name="rows"
              maxLength={24000}
              placeholder={'[{"name":"Example","phone":"+971500000000"}]'}
              required
            />
          </label>
          <label className="check-row">
            <input name="commit" type="checkbox" />
            <span>Commit validated records</span>
          </label>
          <p className="fine-print">
            Up to 1,000 rows within the request size limit. Imported contacts
            have unknown permission and cannot receive messages.
          </p>
        </MutationForm>
        {preview !== null && (
          <pre className="notice wrap-id">
            {JSON.stringify(preview, null, 2)}
          </pre>
        )}
      </div>
    </details>
  );
}
export function ExceptionResolution({ id }: { id: string }) {
  return (
    <MutationForm
      label="Resolve exception"
      submit={(data) =>
        request(`/admin/payment-exceptions/${id}/resolve`, "POST", {
          outcome: data.get("outcome"),
          reference: String(data.get("reference") ?? "").trim() || undefined,
          notes: data.get("notes"),
        })
      }
    >
      <label>
        Resolution outcome
        <select name="outcome" required defaultValue="refund_required">
          <option value="refund_required">Refund required (creates refund record)</option>
          <option value="matched_other">Matched to another record</option>
          <option value="no_funds_received">No funds received</option>
        </select>
      </label>
      <label>
        Bank / payment reference (optional)
        <input name="reference" minLength={2} maxLength={200} />
      </label>
      <label>
        Resolution notes
        <textarea name="notes" minLength={3} maxLength={1000} required />
      </label>
    </MutationForm>
  );
}
export function ReviewModeration({ id }: { id: string }) {
  return (
    <MutationForm
      label="Save review decision"
      submit={(data) =>
        request(`/admin/reviews/${id}/moderate`, "POST", {
          status: data.get("status"),
          reason: data.get("reason"),
        })
      }
    >
      <label>
        Decision
        <select name="status" required defaultValue="approved">
          <option value="approved">Approve for public listing</option>
          <option value="rejected">Reject review</option>
        </select>
      </label>
      <label>
        Moderation reason
        <textarea name="reason" minLength={3} maxLength={1000} required />
      </label>
    </MutationForm>
  );
}
export function SettlementPrepare() {
  return (
    <MutationForm
      label="Prepare weekly settlement batch"
      submit={(data) =>
        request("/admin/settlements/prepare", "POST", {
          batchDate: data.get("batchDate"),
        })
      }
    >
      <label>
        Batch date (YYYY-MM-DD)
        <input name="batchDate" type="date" required />
      </label>
    </MutationForm>
  );
}
export function SettlementExecute({ id }: { id: string }) {
  return (
    <MutationForm
      label="Mark settlement executed"
      submit={(data) =>
        request(`/admin/settlements/${id}/execute`, "POST", {
          executionReference: data.get("executionReference"),
        })
      }
    >
      <label>
        Bank / WPS execution reference
        <input name="executionReference" minLength={3} maxLength={200} required />
      </label>
    </MutationForm>
  );
}
export function SubscriptionPlanForm() {
  return (
    <MutationForm
      label="Save subscription plan"
      submit={(data) => {
        const priceRaw = String(data.get("annualPriceAed") ?? "").trim();
        const taxRaw = String(data.get("taxPercent") ?? "").trim();
        const slotsRaw = String(data.get("promotionSlots") ?? "").trim();
        return request("/admin/subscription-plans", "PUT", {
          code: data.get("code"),
          name: String(data.get("name") ?? "").trim(),
          annualPriceFils: priceRaw !== "" ? Math.round(Number(priceRaw) * 100) : undefined,
          taxBps: taxRaw !== "" ? Math.round(Number(taxRaw) * 100) : undefined,
          promotionSlots: slotsRaw !== "" ? Number(slotsRaw) : undefined,
          published: data.get("published") === "on",
        });
      }}
    >
      <label>
        Plan tier
        <select name="code" required defaultValue="discover">
          <option value="discover">Discover</option>
          <option value="spotlight">Spotlight</option>
          <option value="signature">Signature</option>
        </select>
      </label>
      <label>
        Display name
        <input name="name" maxLength={120} required />
      </label>
      <label>
        Annual price (AED)
        <input name="annualPriceAed" type="number" step="0.01" min="0.01" />
      </label>
      <label>
        Tax (%)
        <input name="taxPercent" type="number" step="0.01" min="0" max="100" />
      </label>
      <label>
        Concurrent promotion slots
        <input name="promotionSlots" type="number" min="0" step="1" />
      </label>
      <label className="check-row">
        <input name="published" type="checkbox" />
        <span>Publish plan (requires price, tax, and slot limit)</span>
      </label>
      <p className="fine-print">
        Saving an existing tier creates a new plan version. Previously submitted partner applications and issued invoices keep their saved snapshot.
      </p>
    </MutationForm>
  );
}
export function SubscriptionInvoiceForm({
  providers = [],
  plans = [],
}: {
  providers?: Array<{
    id: string;
    name: string;
    selected_plan_id?: string | null;
    selected_plan_name?: string | null;
  }>;
  plans?: Array<{
    id: string;
    name: string;
    code: string;
    version: number;
    total_fils: number;
  }>;
}) {
  const [providerId, setProviderId] = useState(providers[0]?.id ?? "");
  const selectedProvider = providers.find((p) => p.id === providerId);
  const [planId, setPlanId] = useState(
    selectedProvider?.selected_plan_id && plans.some((pl) => pl.id === selectedProvider.selected_plan_id)
      ? selectedProvider.selected_plan_id
      : (plans[0]?.id ?? ""),
  );
  return (
    <MutationForm
      label="Issue subscription invoice"
      submit={(data) =>
        request("/admin/subscription-invoices", "POST", {
          providerId: providers.length ? providerId : data.get("providerId"),
          planId: plans.length ? planId : data.get("planId"),
        })
      }
    >
      {providers.length > 0 ? (
        <label>
          Approved partner
          <select
            name="providerId"
            value={providerId}
            required
            onChange={(event) => {
              const next = event.target.value;
              setProviderId(next);
              const match = providers.find((p) => p.id === next);
              if (match?.selected_plan_id && plans.some((pl) => pl.id === match.selected_plan_id)) {
                setPlanId(match.selected_plan_id);
              }
            }}
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.selected_plan_name ? ` (selected: ${p.selected_plan_name})` : ""}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          Provider ID
          <input name="providerId" required pattern="[0-9a-fA-F-]{36}" />
        </label>
      )}
      {plans.length > 0 ? (
        <label>
          Published plan
          <select
            name="planId"
            value={planId}
            required
            onChange={(event) => setPlanId(event.target.value)}
          >
            {plans.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.name} ({pl.code} · v{pl.version}) — AED {(pl.total_fils / 100).toFixed(2)} incl. tax
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          Published plan ID
          <input name="planId" required pattern="[0-9a-fA-F-]{36}" />
        </label>
      )}
    </MutationForm>
  );
}
export function SubscriptionInvoiceVerify({ id }: { id: string }) {
  return (
    <MutationForm
      label="Verify subscription payment"
      submit={(data) =>
        request(`/admin/subscription-invoices/${id}/verify`, "POST", {
          reference: data.get("reference"),
        })
      }
    >
      <label>
        Bank / payment reference
        <input name="reference" minLength={3} maxLength={200} required />
      </label>
    </MutationForm>
  );
}
export function RefundCompletion({ id }: { id: string }) {
  return (
    <MutationForm
      label="Record completed refund"
      submit={(data) =>
        request(`/admin/refunds/${id}/complete`, "POST", {
          reference: data.get("reference"),
        })
      }
    >
      <label>
        Verified refund evidence reference
        <input name="reference" minLength={5} maxLength={500} required />
      </label>
    </MutationForm>
  );
}
export function SuppressContact({ id }: { id: string }) {
  return (
    <MutationForm
      label="Suppress contact"
      submit={() => request(`/admin/contacts/${id}/suppress`, "POST", {})}
    >
      <p className="fine-print">
        Suppressing a contact blocks eligibility even if permission was
        previously verified.
      </p>
    </MutationForm>
  );
}
