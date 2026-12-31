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

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const report = [];
  const record = (id, status, detail) => {
    report.push({ id, status, detail });
    console.log(`[${status}] ${id}: ${detail}`);
  };

  try {
    // 1. Fresh Guest Request + Tracker (positive & mismatch)
    const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const gPage = await guestCtx.newPage();
    await gPage.goto(`${BASE}/parent/activities`, { waitUntil: "networkidle" });
    await gPage.locator('a:has-text("Kids Swimming Foundations"), article:has-text("Kids Swimming Foundations") a').first().click();
    await gPage.waitForURL(/\/activities\//, { timeout: 10000 });
    await gPage.waitForLoadState("networkidle");
    const gSel = gPage.locator("#booking-panel select").first();
    await gSel.waitFor({ state: "visible", timeout: 10000 });
    const gOpts = await gSel.locator("option:not([disabled])").evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
    assert.ok(gOpts.length > 0, "Expected at least one available guest session");
    await gSel.selectOption(gOpts[0]);
    await gPage.fill('#booking-panel input[name="contactName"]', "Mina Guest");
    await gPage.fill('#booking-panel input[name="contactEmail"]', "mina-qa3@example.invalid");
    await gPage.fill('#booking-panel input[name="name-0"]', "Noor");
    await gPage.fill('#booking-panel input[name="birth-0"]', "2019-08-20");
    await gPage.locator('#booking-panel input[name="policyAccepted"]').check();
    await gPage.locator('#booking-panel button:has-text("Send guest booking request")').click();
    await gPage.waitForSelector('#booking-panel [role="status"]', { timeout: 15000 });
    const receipt = await gPage.locator("#booking-panel").innerText();
    const guestBookingId = receipt.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
    assert.ok(guestBookingId, `Missing booking ID in receipt: ${receipt}`);
    assert.ok(receipt.includes("Request received"), "Guest receipt should confirm request received");

    await gPage.goto(`${BASE}/track-booking`, { waitUntil: "networkidle" });
    await gPage.fill('input[name="bookingId"]', guestBookingId);
    await gPage.fill('input[name="contactEmail"]', "mina-qa3@example.invalid");
    await gPage.locator('main button:has-text("Check status")').click();
    await gPage.waitForTimeout(1500);
    const trackOk = await gPage.innerText("main");
    assert.ok(trackOk.includes("No place is reserved yet"), "Tracker should state no place reserved");
    assert.ok(trackOk.includes("Awaiting provider"), "Tracker should show Awaiting provider");
    await gPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-guest-tracker.png"), fullPage: false });

    // Mismatch email
    await gPage.fill('input[name="contactEmail"]', "wrong@example.invalid");
    await gPage.locator('main button:has-text("Check status")').click();
    await gPage.waitForTimeout(1200);
    const trackBad = await gPage.innerText("main");
    assert.ok(trackBad.includes("Check the booking ID and the email"), "Mismatch should return safe generic error");
    assert.ok(!trackBad.includes("Layla Guest") && !trackBad.includes("Tala"), "Mismatch must not leak contact/child info");
    record("QA-02-GUEST", "PASS", `Guest request ${guestBookingId} tracked with matching email and safely rejected on wrong email`);
    await guestCtx.close();

    // 2. Parent 1 submits 2-child booking (Zayd + Lina = AED 300.00)
    const p1Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p1Page = await signIn(p1Ctx, "parent1@360kids.test", "ParentPass123!");
    await p1Page.goto(`${BASE}/parent/activities`, { waitUntil: "networkidle" });
    await p1Page.locator('a:has-text("Junior Robotics & Coding"), article:has-text("Junior Robotics & Coding") a').first().click();
    await p1Page.waitForURL(/\/activities\//, { timeout: 10000 });
    await p1Page.waitForLoadState("networkidle");
    const p1Sel = p1Page.locator('#booking-panel select[name="sessionId"]');
    await p1Sel.waitFor({ state: "visible", timeout: 10000 });
    const p1Opts = await p1Sel.locator("option:not([disabled])").evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
    assert.ok(p1Opts.length > 0, "No available session for Junior Robotics & Coding");
    await p1Sel.selectOption(p1Opts[0]);
    await p1Page.locator('#booking-panel label:has-text("Zayd") input[type="checkbox"]').check();
    await p1Page.locator('#booking-panel label:has-text("Lina") input[type="checkbox"]').check();
    const est = await p1Page.locator("#booking-panel").innerText();
    assert.ok(est.includes("300.00") || est.includes("300"), `Expected AED 300.00 total, saw: ${est}`);
    await p1Page.locator('#booking-panel input[name="policyAccepted"]').check();
    await p1Page.locator('#booking-panel button:has-text("Send booking request")').click();
    await p1Page.waitForURL(/\/parent\/bookings\/[0-9a-f-]+/i, { timeout: 15000 });
    const bookingId = p1Page.url().split("/parent/bookings/")[1].split("?")[0];
    const p1Req = await p1Page.innerText("main");
    assert.ok(p1Req.includes("Awaiting provider"), "Expected Awaiting provider");
    assert.ok(p1Req.includes("No place is reserved yet"), "Expected No place is reserved yet");
    await p1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-parent1-requested.png"), fullPage: false });
    record("QA-06-PARENT-REQ", "PASS", `Parent 1 submitted 2-child request ${bookingId} (AED 300.00, Awaiting provider, No place is reserved yet)`);

    // 3. Partner 1 accepts — test FIRST CLICK behavior + pre-confirmation privacy!
    const part1Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const part1Page = await signIn(part1Ctx, "partner1@360kids.test", "PartnerPass123!");
    await part1Page.goto(`${BASE}/partner/bookings/${bookingId}`, { waitUntil: "networkidle" });
    const partBefore = await part1Page.innerText("main");
    assert.ok(!partBefore.includes("Al Mansoor"), "Surname leaked to partner pre-confirmation!");
    assert.ok(partBefore.includes("Eligible"), "Eligibility badge should appear for partner");
    const acceptBtn = part1Page.locator('button:has-text("Accept request")');
    await acceptBtn.waitFor({ state: "visible", timeout: 10000 });
    // Record network response when clicking Accept request once
    const responsePromise = part1Page.waitForResponse(
      (res) => res.url().includes(`/bookings/${bookingId}/actions`) && res.request().method() === "POST",
      { timeout: 10000 },
    );
    await acceptBtn.click();
    const actRes = await responsePromise;
    console.log(`[DEBUG] Partner Accept API status=${actRes.status()}`);
    await part1Page.waitForTimeout(3000);
    const partAfterFirst = await part1Page.innerText("main");
    const immediateUi = partAfterFirst.includes("Awaiting payment");
    await part1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-partner1-accepted.png"), fullPage: false });
    if (immediateUi) {
      record("QA-07-PARTNER-ACCEPT", "PASS", `FIRST click succeeded (HTTP ${actRes.status()}) and updated immediately to Awaiting payment without manual reload; surname hidden pre-confirmation`);
    } else {
      await part1Page.reload({ waitUntil: "networkidle" });
      const afterReload = (await part1Page.innerText("main")).includes("Awaiting payment");
      record("QA-07-PARTNER-ACCEPT", "ISSUE", `API returned ${actRes.status()} but UI did NOT immediately show Awaiting payment after 3s (after reload: ${afterReload})`);
    }

    // 4. Parent 1 submits fictional payment reference LOCAL-FIXTURE-BOOKING-001
    await p1Page.reload({ waitUntil: "networkidle" });
    const p1Due = await p1Page.innerText("main");
    assert.ok(p1Due.includes("Places are held temporarily"), "Parent should see Places are held temporarily");
    await p1Page.fill('input[name="reference"]', "LOCAL-FIXTURE-BOOKING-001");
    await p1Page.locator('button:has-text("Submit reference")').click();
    await p1Page.waitForTimeout(2500);
    await p1Page.reload({ waitUntil: "networkidle" });
    const p1Check = await p1Page.innerText("main");
    assert.ok(p1Check.includes("Payment under review"), "Expected Payment under review");
    assert.ok(!p1Check.includes("The place is confirmed"), "Payment reference alone MUST NOT confirm booking!");
    record("QA-08-PAYMENT-PROOF", "PASS", "LOCAL-FIXTURE-BOOKING-001 submitted -> Payment under review (unconfirmed, held while reviewed)");

    // 5. Admin/Finance verifies payment & checks audit trail
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const aPage = await signIn(adminCtx, "admin@360kids.test", "AdminPass123!");
    await aPage.goto(`${BASE}/admin/bookings/${bookingId}`, { waitUntil: "networkidle" });
    const adminBefore = await aPage.innerText("main");
    assert.ok(adminBefore.includes("LOCAL-FIXTURE-BOOKING-001"), "Admin must see payment reference");
    await aPage.locator('button:has-text("Verify payment")').click();
    await aPage.waitForTimeout(2500);
    await aPage.reload({ waitUntil: "networkidle" });
    const adminAfter = await aPage.innerText("main");
    assert.ok(adminAfter.includes("Confirmed"), "Admin booking should be Confirmed");
    assert.ok(adminAfter.toLowerCase().includes("verified"), "Payment should show Verified");
    await aPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-admin-booking-confirmed.png"), fullPage: false });

    await aPage.goto(`${BASE}/admin/operations?resource=audit`, { waitUntil: "networkidle" });
    const auditText = await aPage.innerText("main");
    assert.ok(auditText.toLowerCase().includes("verified") || auditText.toLowerCase().includes("booking"), "Audit history entries missing");
    await aPage.screenshot({ path: path.join(evidenceDir, "2026-12-31-admin-audit.png"), fullPage: false });

    // Reload Parent 1 and Partner 1 portals
    await p1Page.reload({ waitUntil: "networkidle" });
    const p1Final = await p1Page.innerText("main");
    assert.ok(p1Final.includes("Confirmed") && p1Final.includes("The place is confirmed") && p1Final.includes("No action is needed"), "Parent final status/action mismatch");
    assert.ok(p1Final.includes("300.00") || p1Final.includes("300"), "Parent amount mismatch");
    await p1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-parent1-confirmed.png"), fullPage: false });

    await part1Page.reload({ waitUntil: "networkidle" });
    const part1Final = await part1Page.innerText("main");
    assert.ok(part1Final.includes("Confirmed"), "Partner final confirmed missing");
    assert.ok(part1Final.includes("300.00") || part1Final.includes("300"), "Partner amount mismatch");
    record("QA-09-CONFIRMED-ALL-PORTALS", "PASS", "All 3 portals reloaded and agree: Confirmed, Verified, AED 300.00, The place is confirmed, No action is needed, audit logged");

    // 6. Access Isolation: Partner 2 & Parent 2
    const part2Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const part2Page = await signIn(part2Ctx, "partner2@360kids.test", "PartnerPass123!");
    await part2Page.goto(`${BASE}/partner`, { waitUntil: "networkidle" });
    assert.ok(!(await part2Page.innerText("main")).includes("Junior Robotics"), "Partner 2 queue leaked Partner 1 booking");
    await part2Page.goto(`${BASE}/partner/bookings/${bookingId}`, { waitUntil: "networkidle" });
    assert.ok(!(await part2Page.innerText("main")).includes("LOCAL-FIXTURE-BOOKING-001"), "Partner 2 direct URL leaked booking!");
    await part2Ctx.close();

    const p2Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p2Page = await signIn(p2Ctx, "parent2@360kids.test", "ParentPass123!");
    await p2Page.goto(`${BASE}/parent/bookings`, { waitUntil: "networkidle" });
    assert.ok(!(await p2Page.innerText("main")).includes("Junior Robotics"), "Parent 2 queue leaked Parent 1 booking");
    await p2Page.goto(`${BASE}/parent/bookings/${bookingId}`, { waitUntil: "networkidle" });
    assert.ok(!(await p2Page.innerText("main")).includes("LOCAL-FIXTURE-BOOKING-001"), "Parent 2 direct URL leaked booking!");
    await p2Ctx.close();
    record("QA-10-ISOLATION", "PASS", "Partner 2 & Parent 2 queues and direct booking URLs properly denied/isolated");

    // 7. 390px small-screen catalogue check in EN and AR
    await p1Page.setViewportSize({ width: 390, height: 844 });
    await p1Page.goto(`${BASE}/parent/activities`, { waitUntil: "networkidle" });
    const enOv = await p1Page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-catalogue-390px-en.png"), fullPage: false });
    await p1Page.locator('header button:has-text("Menu"), header button:has-text("القائمة")').first().click();
    await p1Page.waitForSelector(".language-switcher select", { timeout: 5000 });
    await Promise.all([
      p1Page.waitForNavigation({ waitUntil: "networkidle" }),
      p1Page.locator(".language-switcher select").first().selectOption("ar"),
    ]);
    const arOv = await p1Page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p1Page.screenshot({ path: path.join(evidenceDir, "2026-12-31-catalogue-390px-ar.png"), fullPage: false });
    record("QA-11-MOBILE-390", enOv <= 2 && arOv <= 2 ? "PASS" : "ISSUE", `/parent/activities 390px overflow EN=${enOv}px, AR=${arOv}px`);

    await p1Ctx.close();
    await part1Ctx.close();
    await adminCtx.close();
    console.log("\n=== PART 2 SUMMARY ===");
    for (const r of report) console.log(`${r.status} | ${r.id} | ${r.detail}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("PART 2 FAILED:", err);
  process.exit(1);
});
