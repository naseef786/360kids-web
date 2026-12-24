"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  resolveActiveWorkspaceHref,
  type WorkspaceLink,
  type WorkspaceRole,
} from "@/lib/workspace-navigation";
import { LanguageSwitcher } from "./language-switcher";
import { SignOut } from "./account-controls";
import type { Locale, ShellDictionary } from "@/lib/i18n";

export function MobileAccountMenu({
  signedIn,
  locale,
  dictionary,
  workspaceLinks = [],
  switchers = [],
  role = "parent",
}: {
  workspaceLinks?: WorkspaceLink[];
  switchers?: WorkspaceLink[];
  signedIn: boolean;
  locale: Locale;
  dictionary: ShellDictionary;
  role?: WorkspaceRole;
}) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const close = useCallback((restoreFocus = true) => {
    if (dialogRef.current?.open) dialogRef.current.close();
    setOpenPath(null);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (open && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    } else if (!open && dialogRef.current?.open) {
      dialogRef.current.close();
    }
  }, [open]);

  const activeHref = resolveActiveWorkspaceHref(pathname, workspaceLinks);
  const securityHref = `/account/security?next=${encodeURIComponent(
    role === "partner" ? "/partner" : role === "admin" ? "/admin" : "/parent",
  )}`;
  const accountLinks = workspaceLinks.filter(
    (l) => l.href.startsWith("/account/security") || l.href.endsWith("/notifications"),
  );
  const primaryLinks = workspaceLinks.filter(
    (l) => !l.href.startsWith("/account/security") && !l.href.endsWith("/notifications"),
  );

  return (
    <div className="mobile-menu-wrap">
      <button
        ref={triggerRef}
        type="button"
        className="btn outline small mobile-menu-btn"
        aria-expanded={open}
        aria-controls="mobile-account-menu"
        aria-label={locale === "ar" ? "القائمة والحساب" : "Account and menu"}
        onClick={() => setOpenPath((v) => (v === pathname ? null : pathname))}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        <span>{locale === "ar" ? "القائمة" : "Menu"}</span>
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          id="mobile-account-menu"
          aria-label={locale === "ar" ? "قائمة الحساب" : "Account menu"}
          onCancel={(e) => {
            e.preventDefault();
            close(true);
          }}
          className="mobile-menu-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) close(true);
          }}
        >
          <div className="mobile-menu-panel" dir={locale === "ar" ? "rtl" : "ltr"}>
            <div className="mobile-menu-head">
              <strong>{locale === "ar" ? "الحساب والإعدادات" : "Account & Settings"}</strong>
              <button type="button" className="btn outline small" onClick={() => close(true)}>
                {locale === "ar" ? "إغلاق" : "Close"}
              </button>
            </div>
            <div className="mobile-menu-body">
              <div className="mobile-menu-row">
                <LanguageSwitcher locale={locale} label={dictionary.language} />
              </div>

              <nav className="mobile-menu-links" aria-label={dictionary.workspaceNavigation}>
                {primaryLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={activeHref === link.href ? "page" : undefined}
                    onClick={() => close(false)}
                  >
                    {link.label}
                  </Link>
                ))}

                {primaryLinks.length === 0 && (
                  <Link href="/parent/activities" onClick={() => close(false)}>
                    {dictionary.explore}
                  </Link>
                )}

                {role === "parent" && (
                  <Link href="/track-booking" aria-current={pathname === "/track-booking" ? "page" : undefined}
                    onClick={() => close(false)}>
                    {locale === "ar" ? "تتبّع الحجز" : "Track booking"}
                  </Link>
                )}

                {accountLinks.length > 0 ? (
                  accountLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={activeHref === link.href ? "page" : undefined}
                      onClick={() => close(false)}
                    >
                      {link.label}
                    </Link>
                  ))
                ) : (
                  signedIn && (
                    <Link href={securityHref} onClick={() => close(false)}>
                      {locale === "ar" ? "أمان الحساب" : "Account security"}
                    </Link>
                  )
                )}

                {switchers.map((link) => (
                  <Link key={link.href} href={link.href} onClick={() => close(false)}>
                    {link.label}
                  </Link>
                ))}

                {!signedIn && (
                  <>
                    <Link href="/login" onClick={() => close(false)}>
                      {dictionary.signIn}
                    </Link>
                    <Link href="/signup" onClick={() => close(false)}>
                      {locale === "ar" ? "إنشاء حساب" : "Create account"}
                    </Link>
                    <Link href="/partner/apply" onClick={() => close(false)}>
                      {dictionary.becomePartner}
                    </Link>
                  </>
                )}
              </nav>

              {signedIn && (
                <div className="mobile-menu-signout">
                  <SignOut
                    locale={locale}
                    label={dictionary.signOut}
                    pendingLabel={dictionary.signingOut}
                  />
                </div>
              )}
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
