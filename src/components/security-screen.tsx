"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { fetchJson, RequestError } from "@/lib/http";
import type { MfaEnrollment, MfaStatus } from "@/lib/mfa-handler";
import type { Locale } from "@/lib/i18n";
import { securityCopy } from "@/lib/security-copy";

function localizedMfaError(error: unknown, locale: Locale): { message: string; needsSignIn: boolean } {
  const copy = securityCopy[locale];
  if (error instanceof RequestError) {
    if (error.status === 401 || error.code === "SESSION_EXPIRED") {
      return { message: copy.expiredSession, needsSignIn: true };
    }
    if (error.status === 429 || error.code === "RATE_LIMITED") {
      return { message: copy.rateLimited, needsSignIn: false };
    }
    if (error.code === "INVALID_CODE") {
      return { message: copy.invalidCode, needsSignIn: false };
    }
    if (error.code === "PENDING_SETUP") {
      return { message: copy.pendingSetup, needsSignIn: false };
    }
    if (error.code === "FACTOR_NOT_FOUND") {
      return { message: copy.factorNotFound, needsSignIn: false };
    }
    if (locale === "en" && error.status < 500) {
      return { message: error.message, needsSignIn: false };
    }
  }
  return { message: copy.unavailable, needsSignIn: false };
}

export function SecurityScreen({ next, locale }: { next: string; locale: Locale }) {
  const copy = securityCopy[locale];
  const router = useRouter();
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [enrollment, setEnrollment] = useState<MfaEnrollment | null>(null);
  const [factorId, setFactorId] = useState("");
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; needsSignIn: boolean } | null>(null);
  const lock = useRef(false);

  const call = <T,>(body: object, signal?: AbortSignal) =>
    fetchJson<T>("/api/auth/mfa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });

  useEffect(() => {
    const controller = new AbortController();
    call<MfaStatus>({ action: "status" }, controller.signal)
      .then((value) => {
        setStatus(value);
        setFactorId(value.factors[0]?.id ?? "");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(localizedMfaError(e, locale));
      });
    return () => controller.abort();
  }, [locale]);

  async function perform(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(localizedMfaError(e, locale));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function reload() {
    const value = await call<MfaStatus>({ action: "status" });
    setStatus(value);
    setFactorId(value.factors[0]?.id ?? "");
  }

  async function copySetupKey() {
    if (!enrollment?.secret || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(enrollment.secret);
      setCopied(true);
    } catch {
      setShow(true);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const code = String(new FormData(form).get("code") ?? "").replace(/\s+/g, "");
    await perform(async () => {
      const result = await call<{ next: string }>({
        action: "verify",
        factorId: enrollment?.factorId ?? factorId,
        code,
        next,
      });
      form.reset();
      setEnrollment(null);
      setShow(false);
      setCopied(false);
      router.replace(result.next);
      router.refresh();
    });
  }

  return (
    <section className="panel form-stack security-panel" aria-busy={busy} dir={locale === "ar" ? "rtl" : "ltr"}>
      {error && (
        <div className="notice error stack" role="alert">
          <p>{error.message}</p>
          <div className="card-actions">
            {!error.needsSignIn && (
              <button
                type="button"
                className="btn outline small"
                disabled={busy}
                onClick={() => void perform(reload)}
              >
                {copy.retry}
              </button>
            )}
            <Link
              className={error.needsSignIn ? "btn small" : "btn outline small"}
              href={`/login?next=${encodeURIComponent(`/account/security?next=${encodeURIComponent(next)}`)}`}
            >
              {copy.signin}
            </Link>
          </div>
        </div>
      )}

      {!status && !error && <p role="status">{copy.loading}</p>}

      {status?.verified ? (
        <div className="stack" role="status" aria-live="polite">
          <h3>{copy.step3Title}</h3>
          <p className="notice success">{copy.verified}</p>
          <div>
            <Link className="btn" href={next}>
              {copy.next}
            </Link>
          </div>
        </div>
      ) : (
        status && (
          <div className="stack">
            {enrollment && (
              <div className="form-stack">
                <h3>{copy.step1Title}</h3>
                <p>{copy.setup}</p>
                {/* Render trusted Auth QR data as an image, never inject SVG into the DOM. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={enrollment.qrCode}
                  alt={copy.qr}
                  width={220}
                  height={220}
                  style={{ maxWidth: "100%", height: "auto" }}
                />
                <label>
                  {copy.secret}
                  <input
                    type={show ? "text" : "password"}
                    readOnly
                    value={enrollment.secret}
                    autoComplete="off"
                    spellCheck={false}
                    dir="ltr"
                  />
                </label>
                <div className="card-actions">
                  <button
                    type="button"
                    className="btn outline small"
                    onClick={() => setShow(!show)}
                  >
                    {show ? copy.hide : copy.show}
                  </button>
                  <button
                    type="button"
                    className="btn outline small"
                    onClick={() => void copySetupKey()}
                  >
                    {copied ? copy.copiedKey : copy.copyKey}
                  </button>
                </div>
              </div>
            )}

            {(enrollment || status.factors.length > 0) && (
              <form onSubmit={verify} className="form-stack" noValidate>
                <h3>{copy.step2Title}</h3>
                {!enrollment && status.factors.length > 1 && (
                  <label>
                    {copy.choose}
                    <select
                      value={factorId}
                      onChange={(e) => setFactorId(e.target.value)}
                      disabled={busy}
                    >
                      {status.factors.map((f, i) => (
                        <option key={f.id} value={f.id}>
                          {copy.choose} {i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  {copy.code}
                  <span className="record-meta">{copy.codeHint}</span>
                  <input
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    minLength={6}
                    maxLength={6}
                    required
                    disabled={busy}
                    dir="ltr"
                  />
                </label>
                <button className="btn" disabled={busy}>
                  {busy ? copy.pending : copy.submit}
                </button>
              </form>
            )}

            {!enrollment && status.pending.length > 0 && (
              <p className="notice">{copy.unfinished}</p>
            )}

            {(enrollment ? [{ id: enrollment.factorId }] : status.pending).map((f) => (
              <button
                key={f.id}
                type="button"
                className="btn outline"
                disabled={busy}
                onClick={() =>
                  void perform(async () => {
                    await call({ action: "cancel-enrollment", factorId: f.id });
                    setEnrollment(null);
                    setShow(false);
                    setCopied(false);
                    await reload();
                  })
                }
              >
                {copy.cancel}
              </button>
            ))}

            {!enrollment && status.canEnroll && (
              <div className="stack">
                <h3>{copy.step1Title}</h3>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() =>
                    void perform(async () => {
                      setEnrollment(await call<MfaEnrollment>({ action: "enroll" }));
                    })
                  }
                >
                  {copy.enroll}
                </button>
              </div>
            )}

            {!enrollment && !status.canEnroll && !status.factors.length && !status.pending.length && (
              <p className="notice">{copy.other}</p>
            )}
          </div>
        )
      )}
    </section>
  );
}
