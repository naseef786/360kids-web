"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { RelaxedFilter } from "./recommended-activities";

export type RecommendationTrigger =
  | "empty_search"
  | "declined_booking"
  | "expired_booking"
  | "cancelled_by_provider";

export function RecommendationLink({
  href,
  className,
  trigger,
  activityId,
  position,
  relaxedFilters,
  children,
}: {
  href: string;
  className?: string;
  trigger: RecommendationTrigger;
  activityId: string;
  position: number;
  relaxedFilters: RelaxedFilter[];
  children: ReactNode;
}) {
  function recordClick() {
    void fetch("/api/backend/recommendations/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trigger,
        eventType: "click",
        activityId,
        position,
        relaxedFilters,
      }),
      keepalive: true,
    }).catch(() => undefined);
  }

  return (
    <Link href={href} className={className} onClick={recordClick}>
      {children}
    </Link>
  );
}
