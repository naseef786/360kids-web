import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const evidenceDir = path.resolve(__dirname, "..", "..", "docs", "e2e-evidence");
const BASE = "http://localhost:3000";

async function signIn(context, email, password) {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 });
  return page;
}

async function checkNoOverflow(page, label) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  console.log(`[VIEWPORT] ${label}: horizontal overflow = ${overflow}px`);
  return overflow;
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const report = [];
  const record = (id, status, detail) => {
    report.push({ id, status, detail });
    console.log(`[${status}] ${id}: ${detail}`);
  };

  try {
    // 1. GUEST: Discovery, EN/AR RTL, Guest Booking & Tracker
    const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const gPage = await guestCtx.newPage();
    await gPage.goto(BASE, { waitUntil: "networkidle" });
    const homeText = await gPage.innerText("body");
    assert.ok(homeText.includes("Junior Robotics & Coding"), "Robotics activity missing on home");
    assert.ok(homeText.includes("Kids Swimming Foundations"), "Swimming activity missing on home");
    await gPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-home-desktop-en.png"), fullPage: false });

    // Switch to Arabic via Menu -> language switcher and verify dir="rtl"
    await gPage.locator('header button:has-text("Menu"), header button:has-text("القائمة")').first().click();
    await gPage.waitForSelector(".language-switcher select", { timeout: 5000 });
    await Promise.all([
      gPage.waitForNavigation({ waitUntil: "networkidle" }),
      gPage.locator(".language-switcher select").first().selectOption("ar"),
    ]);
    const dir = await gPage.getAttribute("html", "dir");
    await gPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-home-desktop-ar.png"), fullPage: false });
    assert.equal(dir, "rtl", "HTML dir should be rtl in Arabic");
    await gPage.locator('header button:has-text("Menu"), header button:has-text("القائمة")').first().click();
    await gPage.waitForSelector(".language-switcher select", { timeout: 5000 });
    await Promise.all([
      gPage.waitForNavigation({ waitUntil: "networkidle" }),
      gPage.locator(".language-switcher select").first().selectOption("en"),
    ]);
    record("QA-01-RTL", "PASS", `Arabic toggle sets dir="${dir}" and restores EN`);

    // Guest booking submission on Kids Swimming Foundations
    await gPage.goto(`${BASE}/parent/activities`, { waitUntil: "networkidle" });
    await gPage.locator('a:has-text("Kids Swimming Foundations"), article:has-text("Kids Swimming Foundations") a').first().click();
    await gPage.waitForLoadState("networkidle");
    const sessionSelect = gPage.locator("#booking-panel select").first();
    await sessionSelect.waitFor({ state: "visible", timeout: 10000 });
    const opts = await sessionSelect.locator("option:not([disabled])").evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
    console.log("[DEBUG] Guest session options:", opts);
    assert.ok(opts.length > 0, "Expected at least one available session for Kids Swimming Foundations");
    await sessionSelect.selectOption(opts[0]);
    await gPage.waitForTimeout(300);
    await gPage.fill('#booking-panel input[name="contactName"]', "Sara Guest");
    await gPage.fill('#booking-panel input[name="contactEmail"]', "sara-guest@example.invalid");
    await gPage.fill('#booking-panel input[name="name-0"]', "Mona");
    await gPage.fill('#booking-panel input[name="birth-0"]', "2019-06-15");
    await gPage.locator('#booking-panel input[name="policyAccepted"]').check();
    await gPage.locator('#booking-panel button:has-text("Send guest booking request")').click();
    await gPage.waitForTimeout(2000);
    const guestResultText = await gPage.locator("#booking-panel").innerText();
    const idMatch = guestResultText.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (idMatch) {
      const guestBookingId = idMatch[0];
      await gPage.goto(`${BASE}/track-booking`, { waitUntil: "networkidle" });
      await gPage.fill('input[name="bookingId"]', guestBookingId);
      await gPage.fill('input[name="contactEmail"]', "sara-guest@example.invalid");
      await gPage.locator('main button:has-text("Check status")').first().click();
      await gPage.waitForTimeout(1500);
      const trackOk = await gPage.innerText("main");
      assert.ok(trackOk.toLowerCase().includes("awaiting") || trackOk.toLowerCase().includes("requested") || trackOk.toLowerCase().includes("no place"), "Tracker should show pending state");
      await gPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-guest-tracker.png"), fullPage: false });

      // Negative mismatch check
      await gPage.fill('input[name="contactEmail"]', "wrong@example.invalid");
      await gPage.locator('main button:has-text("Check status")').first().click();
      await gPage.waitForTimeout(1200);
      const trackBad = await gPage.innerText("main");
      assert.ok(!trackBad.includes("Sara Guest"), "Mismatch must not leak contact name");
      record("QA-02-GUEST", "PASS", `Guest request ${guestBookingId} tracked with matching email and denied on mismatch`);
    } else {
      await gPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-guest-form-state.png"), fullPage: true });
      record("QA-02-GUEST", "ISSUE", `Could not find booking UUID in guest panel text: ${guestResultText.slice(0, 200)}`);
    }
    await guestCtx.close();

    // 2. ADMIN: Publish Discover & Spotlight subscription plans
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const aPage = await signIn(adminCtx, "admin@360kids.test", "AdminPass123!");
    await aPage.goto(`${BASE}/admin/operations?resource=subscription-plans`, { waitUntil: "networkidle" });
    await aPage.locator('details summary:has-text("Configure subscription plan")').click();

    // Publish Discover
    await aPage.selectOption('select[name="code"]', "discover");
    await aPage.fill('input[name="name"]', "Discover Annual");
    await aPage.fill('input[name="annualPriceAed"]', "1200");
    await aPage.fill('input[name="taxPercent"]', "5");
    await aPage.fill('input[name="promotionSlots"]', "0");
    await aPage.check('input[name="published"]');
    await aPage.locator('button:has-text("Save subscription plan")').click();
    await aPage.waitForSelector('p[role="status"]', { timeout: 10000 });

    // Publish Spotlight
    await aPage.selectOption('select[name="code"]', "spotlight");
    await aPage.fill('input[name="name"]', "Spotlight Annual");
    await aPage.fill('input[name="annualPriceAed"]', "2400");
    await aPage.fill('input[name="taxPercent"]', "5");
    await aPage.fill('input[name="promotionSlots"]', "2");
    await aPage.check('input[name="published"]');
    await aPage.locator('button:has-text("Save subscription plan")').click();
    await aPage.waitForTimeout(1500);
    await aPage.reload({ waitUntil: "networkidle" });
    const plansText = await aPage.innerText("main");
    assert.ok(plansText.includes("Discover Annual"), "Discover Annual missing");
    assert.ok(plansText.includes("Spotlight Annual"), "Spotlight Annual missing");
    assert.ok(plansText.includes("1,260") || plansText.includes("1260.00"), "Discover tax-inclusive total missing");
    assert.ok(plansText.includes("2,520") || plansText.includes("2520.00"), "Spotlight tax-inclusive total missing");
    await aPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-admin-plans.png"), fullPage: true });
    record("QA-03-PLANS", "PASS", "Admin published Discover (AED 1,260 incl. tax, 0 slots) and Spotlight (AED 2,520 incl. tax, 2 slots)");

    // 3. NEW APPLICANT: Detailed registration + package selection + pending isolation
    const appCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const apPage = await appCtx.newPage();
    await apPage.goto(`${BASE}/signup`, { waitUntil: "networkidle" });
    await apPage.fill('input[name="email"]', "newpartner-e2e@example.invalid");
    await apPage.fill('input[name="password"]', "ApplicantPass123!");
    await apPage.locator('form button[type="submit"]').first().click();
    await apPage.waitForTimeout(1500);
    // Sign in explicitly in case signup redirects or shows message
    if (apPage.url().includes("/signup") || apPage.url().includes("/login")) {
      await apPage.goto(`${BASE}/login`, { waitUntil: "networkidle" });
      await apPage.fill('input[name="email"]', "newpartner-e2e@example.invalid");
      await apPage.fill('input[name="password"]', "ApplicantPass123!");
      await apPage.locator('form button[type="submit"]').first().click();
      await apPage.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
    }
    await apPage.goto(`${BASE}/partner/apply`, { waitUntil: "networkidle" });
    const applyText = await apPage.innerText("main");
    assert.ok(applyText.includes("Discover Annual"), "Applicant cannot see Discover Annual!");
    assert.ok(applyText.includes("Spotlight Annual"), "Applicant cannot see Spotlight Annual!");
    await apPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-partner-apply-desktop.png"), fullPage: true });

    await apPage.fill('input[name="name"]', "Al Wasl Creative Studio");
    await apPage.fill('input[name="legalName"]', "Al Wasl Creative Studio LLC");
    await apPage.fill('input[name="tradeLicenseNumber"]', "DED-998877");
    await apPage.fill('input[name="contactName"]', "Nadia Test");
    await apPage.fill('input[name="businessEmail"]', "nadia@alwasl.example.invalid");
    await apPage.fill('input[name="businessPhone"]', "+971501234567");
    await apPage.fill('input[name="area"]', "Al Wasl");
    await apPage.fill('textarea[name="description"]', "Creative painting and pottery classes for children aged 5-12 in Dubai.");
    await apPage.locator('label:has-text("Arts") input[type="checkbox"]').check();
    await apPage.locator('label:has-text("Spotlight Annual") input[type="radio"]').check();
    await apPage.check('input[name="termsAccepted"]');
    await apPage.locator('button:has-text("Submit partner application")').click();
    await apPage.waitForSelector('p[role="status"]', { timeout: 10000 });
    await apPage.reload({ waitUntil: "networkidle" });
    const afterApplyText = await apPage.innerText("main");
    assert.ok(afterApplyText.includes("Al Wasl Creative Studio"), "Pending card missing");
    assert.ok(afterApplyText.includes("Spotlight Annual"), "Selected package snapshot missing on pending card");
    assert.ok(afterApplyText.includes("DED-998877"), "Trade license missing on pending card");

    // Verify pending applicant cannot access operational /partner
    await apPage.goto(`${BASE}/partner`, { waitUntil: "networkidle" });
    const blockedUrl = apPage.url();
    const pendingPartnerBlocked = !blockedUrl.endsWith("/partner");
    assert.ok(pendingPartnerBlocked, `Pending applicant should not stay on /partner (stayed on ${blockedUrl})`);
    record("QA-04-PARTNER-APPLY", "PASS", `Applicant registered with Spotlight Annual snapshot and was blocked from operational /partner (redirected to ${new URL(blockedUrl).pathname})`);

    // Small screen 390px check on /partner/apply
    await apPage.setViewportSize({ width: 390, height: 844 });
    await apPage.goto(`${BASE}/partner/apply`, { waitUntil: "networkidle" });
    const applyOverflow = await checkNoOverflow(apPage, "/partner/apply 390px EN");
    await apPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-partner-apply-390px.png"), fullPage: false });
    await appCtx.close();

    // 4. ADMIN: Review partner snapshot, approve, issue & verify invoice
    await aPage.goto(`${BASE}/admin/partners`, { waitUntil: "networkidle" });
    const adminPartnersText = await aPage.innerText("main");
    assert.ok(adminPartnersText.includes("Al Wasl Creative Studio LLC"), "Legal name missing in admin review");
    assert.ok(adminPartnersText.includes("DED-998877"), "Trade license missing in admin review");
    assert.ok(adminPartnersText.includes("Spotlight Annual"), "Plan snapshot missing in admin review");
    assert.ok(adminPartnersText.includes("v1"), "Plan version missing in admin review");
    await aPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-admin-partners-snapshot.png"), fullPage: true });

    const alWaslCard = aPage.locator('article:has-text("Al Wasl Creative Studio")').first();
    await alWaslCard.locator('details summary:has-text("Review application")').click();
    await alWaslCard.locator('textarea[name="reason"]').fill("Verified synthetic test license.");
    await alWaslCard.locator('button:has-text("Save review decision")').click();
    await aPage.waitForTimeout(1500);
    await aPage.reload({ waitUntil: "networkidle" });
    assert.ok((await aPage.locator('article:has-text("Al Wasl Creative Studio")').innerText()).includes("approved"), "Provider should be approved");

    await aPage.goto(`${BASE}/admin/operations?resource=subscription-invoices`, { waitUntil: "networkidle" });
    await aPage.locator('details summary:has-text("Issue annual subscription invoice")').click();
    const provOpt = await aPage.locator('select[name="providerId"] option:has-text("Al Wasl Creative Studio")').getAttribute("value");
    await aPage.selectOption('select[name="providerId"]', provOpt);
    await aPage.locator('button:has-text("Issue subscription invoice")').click();
    await aPage.waitForTimeout(1500);
    await aPage.reload({ waitUntil: "networkidle" });
    const invCard = aPage.locator('article:has-text("Al Wasl Creative Studio")').first();
    const invText = await invCard.innerText();
    assert.ok(invText.includes("2520.00") || invText.includes("2,520"), "Invoice amount AED 2,520.00 missing");
    await invCard.locator('details summary:has-text("Verify subscription payment")').click();
    await invCard.locator('input[name="reference"]').fill("LOCAL-SUB-001");
    await invCard.locator('button:has-text("Verify subscription payment")').click();
    await aPage.waitForTimeout(1500);
    await aPage.reload({ waitUntil: "networkidle" });
    assert.ok((await aPage.locator('article:has-text("Al Wasl Creative Studio")').first().innerText()).includes("paid"), "Invoice should be paid");
    await aPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-admin-invoice-paid.png"), fullPage: false });
    record("QA-05-PARTNER-INVOICE", "PASS", "Admin reviewed business/plan snapshot, approved, issued AED 2,520.00 invoice via dropdown, verified LOCAL-SUB-001 -> paid");

    // 5. FULL 2-CHILD BOOKING LIFECYCLE
    const p1Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p1Page = await signIn(p1Ctx, "parent1@360kids.test", "ParentPass123!");
    await p1Page.goto(`${BASE}/parent/activities`, { waitUntil: "networkidle" });
    await p1Page.locator('a:has-text("Junior Robotics & Coding"), article:has-text("Junior Robotics & Coding") a').first().click();
    await p1Page.waitForLoadState("networkidle");
    const sessRadio = p1Page.locator('#booking-panel input[type="radio"]').first();
    if (await sessRadio.count()) await sessRadio.check();
    const zayd = p1Page.locator('#booking-panel label:has-text("Zayd") input[type="checkbox"]').first();
    const lina = p1Page.locator('#booking-panel label:has-text("Lina") input[type="checkbox"]').first();
    await zayd.check();
    await lina.check();
    const estText = await p1Page.locator("#booking-panel").innerText();
    assert.ok(estText.includes("300.00") || estText.includes("300"), "2-child estimate should be AED 300.00");
    await p1Page.locator('#booking-panel input[name="policyAccepted"], #booking-panel label:has-text("cancellation policy") input[type="checkbox"]').first().check();
    await p1Page.locator('#booking-panel button:has-text("Send booking request")').click();
    await p1Page.waitForURL(/\/parent\/bookings\/[0-9a-f-]+/i, { timeout: 15000 });
    const bookingId = p1Page.url().split("/parent/bookings/")[1].split("?")[0];
    const p1ReqText = await p1Page.innerText("main");
    assert.ok(p1ReqText.includes("Awaiting provider"), "Should be Awaiting provider");
    assert.ok(p1ReqText.includes("No place is reserved yet"), "Should explain no place reserved");
    await p1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-parent1-requested.png"), fullPage: false });
    record("QA-06-PARENT-REQ", "PASS", `Parent 1 submitted 2-child request ${bookingId} (AED 300.00, Awaiting provider, No place reserved yet)`);

    // Partner 1 accepts — TEST FIRST CLICK BEHAVIOR!
    const part1Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const part1Page = await signIn(part1Ctx, "partner1@360kids.test", "PartnerPass123!");
    await part1Page.goto(`${BASE}/partner/bookings/${bookingId}`, { waitUntil: "networkidle" });
    const partBeforeText = await part1Page.innerText("main");
    assert.ok(!partBeforeText.includes("Al Mansoor"), "Surname must NOT leak to partner before confirmation");
    await part1Page.locator('button:has-text("Accept request")').click();
    await part1Page.waitForTimeout(3000);
    const partAfterFirstClick = await part1Page.innerText("main");
    const firstClickWorked = partAfterFirstClick.includes("Awaiting payment");
    await part1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-partner1-accepted.png"), fullPage: false });
    if (!firstClickWorked) {
      await part1Page.reload({ waitUntil: "networkidle" });
      const afterReload = await part1Page.innerText("main");
      record("QA-07-PARTNER-ACCEPT", "ISSUE", `First click did NOT immediately show Awaiting payment! After reload: ${afterReload.includes("Awaiting payment")}`);
    } else {
      record("QA-07-PARTNER-ACCEPT", "PASS", "Partner 1 accepted on FIRST click with immediate UI transition to Awaiting payment (no reload needed); surname hidden pre-confirmation");
    }

    // Parent 1 submits fictional payment reference
    await p1Page.reload({ waitUntil: "networkidle" });
    const p1DueText = await p1Page.innerText("main");
    assert.ok(p1DueText.includes("Places are held temporarily"), "Parent should see held status");
    await p1Page.fill('input[name="reference"]', "LOCAL-FIXTURE-BOOKING-001");
    await p1Page.locator('button:has-text("Submit reference")').click();
    await p1Page.waitForTimeout(2500);
    await p1Page.reload({ waitUntil: "networkidle" });
    const p1CheckText = await p1Page.innerText("main");
    assert.ok(p1CheckText.includes("Payment under review"), "Booking must remain unconfirmed under review");
    assert.ok(!p1CheckText.includes("The place is confirmed"), "Payment reference alone MUST NOT confirm booking");
    record("QA-08-PAYMENT-PROOF", "PASS", "LOCAL-FIXTURE-BOOKING-001 submitted -> Payment under review (unconfirmed, places held)");

    // Admin/Finance verifies payment
    await aPage.goto(`${BASE}/admin/bookings/${bookingId}`, { waitUntil: "networkidle" });
    const adminBookingBefore = await aPage.innerText("main");
    assert.ok(adminBookingBefore.includes("LOCAL-FIXTURE-BOOKING-001"), "Admin should see payment ref");
    await aPage.locator('button:has-text("Verify payment")').click();
    await aPage.waitForTimeout(2500);
    await aPage.reload({ waitUntil: "networkidle" });
    const adminBookingAfter = await aPage.innerText("main");
    assert.ok(adminBookingAfter.includes("Confirmed"), "Admin booking should be Confirmed");
    assert.ok(adminBookingAfter.toLowerCase().includes("verified"), "Payment should show Verified");
    await aPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-admin-booking-confirmed.png"), fullPage: false });

    // Audit trail check
    await aPage.goto(`${BASE}/admin/operations?resource=audit`, { waitUntil: "networkidle" });
    const auditText = await aPage.innerText("main");
    assert.ok(auditText.toLowerCase().includes("provider"), "Provider audit missing");
    assert.ok(auditText.toLowerCase().includes("subscription"), "Subscription audit missing");
    await aPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-admin-audit.png"), fullPage: false });

    // Reload Parent 1 and Partner 1 portals
    await p1Page.reload({ waitUntil: "networkidle" });
    const p1Final = await p1Page.innerText("main");
    assert.ok(p1Final.includes("Confirmed") && p1Final.includes("The place is confirmed") && p1Final.includes("No action is needed"), "Parent final confirmed wording missing");
    assert.ok(p1Final.includes("300.00") || p1Final.includes("300"), "Parent amount missing");
    await p1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-parent1-confirmed.png"), fullPage: false });

    await part1Page.reload({ waitUntil: "networkidle" });
    const part1Final = await part1Page.innerText("main");
    assert.ok(part1Final.includes("Confirmed"), "Partner final confirmed status missing");
    assert.ok(part1Final.includes("300.00") || part1Final.includes("300"), "Partner amount missing");
    record("QA-09-CONFIRMED-ALL-PORTALS", "PASS", "All 3 portals agree on Confirmed, Verified, AED 300.00, No action is needed, and audit trail");

    // 6. ISOLATION: Partner 2 & Parent 2
    const part2Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const part2Page = await signIn(part2Ctx, "partner2@360kids.test", "PartnerPass123!");
    await part2Page.goto(`${BASE}/partner`, { waitUntil: "networkidle" });
    assert.ok(!(await part2Page.innerText("main")).includes("Junior Robotics"), "Partner 2 queue leaked Partner 1 booking");
    await part2Page.goto(`${BASE}/partner/bookings/${bookingId}`, { waitUntil: "networkidle" });
    const part2Denied = await part2Page.innerText("main");
    assert.ok(!part2Denied.includes("LOCAL-FIXTURE-BOOKING-001"), "Partner 2 direct URL leaked booking!");
    await part2Ctx.close();

    const p2Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p2Page = await signIn(p2Ctx, "parent2@360kids.test", "ParentPass123!");
    await p2Page.goto(`${BASE}/parent/bookings`, { waitUntil: "networkidle" });
    assert.ok(!(await p2Page.innerText("main")).includes("Junior Robotics"), "Parent 2 list leaked Parent 1 booking");
    await p2Page.goto(`${BASE}/parent/bookings/${bookingId}`, { waitUntil: "networkidle" });
    const p2Denied = await p2Page.innerText("main");
    assert.ok(!p2Denied.includes("LOCAL-FIXTURE-BOOKING-001"), "Parent 2 direct URL leaked booking!");
    await p2Ctx.close();
    record("QA-10-ISOLATION", "PASS", "Partner 2 and Parent 2 queues and direct booking URLs properly isolated");

    // 7. 390px mobile overflow check on catalogue
    await p1Page.setViewportSize({ width: 390, height: 844 });
    await p1Page.goto(`${BASE}/parent/activities`, { waitUntil: "networkidle" });
    const catOverflow = await checkNoOverflow(p1Page, "/parent/activities 390px EN");
    await p1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-catalogue-390px.png"), fullPage: false });
    record("QA-11-MOBILE-390", applyOverflow <= 2 && catOverflow <= 2 ? "PASS" : "ISSUE", `Overflow: /partner/apply=${applyOverflow}px, /parent/activities=${catOverflow}px`);

    await p1Ctx.close();
    await part1Ctx.close();
    await adminCtx.close();

    console.log("\n=== SUMMARY ===");
    for (const r of report) console.log(`${r.status} | ${r.id} | ${r.detail}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("E2E FAILED:", err);
  process.exit(1);
});
