import type { Metadata } from "next";
import { BasketClient } from "@/components/basket-client";
import { Shell, Title } from "@/components/shell";
import { backend, requireIdentity } from "@/lib/server-api";
import { serverDictionary } from "@/lib/server-locale";
import type { Child, Page } from "@/lib/types";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function BasketPage() {
  const [{ actor, token }, { locale }] = await Promise.all([
    requireIdentity("/parent/basket"),
    serverDictionary(),
  ]);
  const childrenPage = await backend<Page<Child>>("/children?page=1&pageSize=50", token);
  const ar = locale === "ar";
  return (
    <Shell actor={actor} role="parent">
      <Title
        title={ar ? "سلة طلبات الحجز" : "Request basket"}
        note={
          ar
            ? "راجع كل نشاط واختر الأطفال بشكل مستقل قبل الإرسال."
            : "Review each session and choose children independently before submitting."
        }
      />
      <BasketClient
        childrenProfiles={childrenPage.items}
        emailVerified={actor.emailVerified === true}
        locale={locale}
      />
    </Shell>
  );
}
