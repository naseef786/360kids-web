import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { Search } from "@/lib/page-query";
import { ContentScreen, PublicPage, SupportScreen, ContactInboxScreen, contentSlugs } from "@/components/service-screens";
import { NotificationScreen } from "@/components/notification-screen";
import { serverLocale } from "@/lib/server-locale";
import { publicMetadata } from "@/lib/seo";

const PUBLIC_PAGE_META: Record<string, { en: [string, string]; ar: [string, string] }> = {
  about: {
    en: ["About 360 Kids Activity", "Learn how 360 Kids Activity connects families in Dubai with trusted children's activity providers."],
    ar: ["عن 360 Kids Activity", "تعرّف على منصة 360 Kids Activity التي تربط العائلات في دبي بمزوّدي الأنشطة الموثوقين."],
  },
  contact: {
    en: ["Contact us", "Reach the 360 Kids Activity team in Dubai for booking, family, or partner enquiries."],
    ar: ["تواصل معنا", "تواصل مع فريق 360 Kids Activity في دبي لاستفسارات العائلات والحجوزات والشركاء."],
  },
  faq: {
    en: ["Frequently Asked Questions", "Answers to common questions about booking requests, availability checks, and cancellations."],
    ar: ["الأسئلة الشائعة", "إجابات عن الأسئلة الشائعة حول طلبات الحجز والتحقق من التوفر والإلغاء."],
  },
  terms: {
    en: ["Terms & Conditions", "Read the terms governing use of the 360 Kids Activity platform."],
    ar: ["الشروط والأحكام", "اطّلع على الشروط والأحكام المنظمة لاستخدام منصة 360 Kids Activity."],
  },
  privacy: {
    en: ["Privacy Policy", "How 360 Kids Activity protects family and children's personal information."],
    ar: ["سياسة الخصوصية", "كيف تحمي منصة 360 Kids Activity بيانات العائلات والأطفال الشخصية."],
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ path: string[] }>;
}): Promise<Metadata> {
  const segments = (await params).path;
  const name = segments.join("/");
  const locale = await serverLocale();
  const meta = PUBLIC_PAGE_META[name];
  if (meta) {
    const [title, description] = meta[locale];
    return publicMetadata({ title, description, path: `/${name}`, locale });
  }
  return { robots: { index: false, follow: false } };
}
const aliases:Record<string,string>={
  activities:"/parent/activities",shop:"/parent/activities",brands:"/parent/activities",
  cart:"/parent/bookings",checkout:"/parent/bookings","my-account":"/parent",
  "sign-in":"/login","become-a-provider":"/partner/apply","become-a-partner":"/partner/apply",
  account:"/parent","account/bookings":"/parent/bookings","account/children":"/parent/profile","account/settings":"/parent/profile","account/support":"/parent/support",
  provider:"/partner","provider/requests":"/partner","provider/activities":"/partner/programs","provider/profile":"/partner/organizations","provider/support":"/partner/support","provider/subscription":"/partner/organizations",
  "admin/providers":"/admin/partners","admin/activities":"/admin/programs","admin/corrections":"/admin/operations","admin/finance":"/admin/operations?resource=refunds","admin/contacts":"/admin/operations?resource=contacts","admin/campaigns":"/admin/operations?resource=campaigns","admin/subscriptions":"/admin/operations?resource=subscriptions","admin/audit":"/admin/operations?resource=audit"
};
export default async function Page({params,searchParams}:{params:Promise<{path:string[]}>;searchParams:Search}) {
  const segments=(await params).path;
  const name=segments.join("/");
  if(aliases[name]) {
    const target=new URL(aliases[name],"https://local.invalid");
    for(const [key,value] of Object.entries(await searchParams)) if(typeof value==="string" && !target.searchParams.has(key)) target.searchParams.set(key,value);
    redirect(target.pathname+target.search);
  }
  if(segments.length===2 && segments[0]==="product-category" && segments[1]) {
    redirect(`/parent/activities?category=${encodeURIComponent(segments[1].replace(/-/g," "))}`);
  }
  if(segments.length===2 && segments[0]==="product" && segments[1]) {
    redirect(`/parent/activities?q=${encodeURIComponent(segments[1].replace(/-/g," "))}`);
  }
  if(contentSlugs.includes(name)) return <PublicPage slug={name}/>;
  if(["parent/notifications","partner/notifications","admin/notifications"].includes(name)) return <NotificationScreen role={name.split("/")[0] as "parent"|"partner"|"admin"} searchParams={searchParams}/>;
  if(name==="admin/content") return <ContentScreen searchParams={searchParams}/>;
  if(["parent/support","partner/support","admin/support"].includes(name)) return <SupportScreen role={name.split("/")[0] as "parent"|"partner"|"admin"} searchParams={searchParams}/>;
  if(name==="admin/contact-submissions") return <ContactInboxScreen searchParams={searchParams}/>;
  notFound();
}
