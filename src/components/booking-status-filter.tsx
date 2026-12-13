"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { stateLabel } from "@/lib/types";
import { parentCopy } from "@/lib/parent-copy";
import type { Locale } from "@/lib/i18n";

export function BookingStatusFilter({ path, query, locale }: {
  path: string; query: Record<string, string>; locale: Locale;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const copy = parentCopy[locale].booking;
  return <form className="bookings-toolbar" action={path} aria-busy={pending}>
    <label>{copy.status}
      <select name="state" defaultValue={query.state ?? ""} onChange={event => {
        const params = new URLSearchParams(query);
        if (event.target.value) params.set("state", event.target.value);
        else params.delete("state");
        params.delete("page");
        start(() => router.push(`${path}?${params}`, { scroll: false }));
      }}>
        <option value="">{copy.allStatuses}</option>
        {["REQUESTED","OFFER_PENDING","PAYMENT_DUE","PAYMENT_CHECKING","CONFIRMED","DECLINED","EXPIRED","CANCELLED"].map(state =>
          <option key={state} value={state}>{stateLabel(state, locale)}</option>
        )}
      </select>
    </label>
    <noscript><button className="btn">{copy.apply}</button></noscript>
  </form>;
}
