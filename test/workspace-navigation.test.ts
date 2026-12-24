import test from "node:test";
import assert from "node:assert/strict";
import { dictionaries } from "../src/lib/i18n";
import {
  buildWorkspaceLinks,
  buildWorkspaceSwitchers,
  resolveActiveWorkspaceHref,
} from "../src/lib/workspace-navigation";
import type { Identity } from "../src/lib/types";

const partnerActor: Identity = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "partner@example.invalid",
  role: "partner",
  roles: ["parent", "partner"],
  active: true,
  capabilities: [],
  assuranceLevel: "aal2",
};

const multiRoleActor: Identity = {
  ...partnerActor,
  role: "admin",
  roles: ["parent", "partner", "superadmin"],
  capabilities: ["content.manage", "support.manage"],
};

test("R3: partner workspace navigation keeps stable order, disambiguates support and preserves security context", () => {
  const first = buildWorkspaceLinks("partner", partnerActor, dictionaries.en, "en");
  const second = buildWorkspaceLinks("partner", partnerActor, dictionaries.en, "en");
  assert.deepEqual(first, second);
  assert.deepEqual(
    first.map((l) => l.href),
    [
      "/partner",
      "/partner/programs",
      "/partner/organizations",
      "/partner/team",
      "/partner/support",
      "/account/security?next=%2Fpartner",
      "/partner/notifications",
    ],
  );
  assert.equal(first.find((l) => l.href === "/partner/support")?.label, "Partner support");
  assert.equal(resolveActiveWorkspaceHref("/partner/bookings/abc", first), "/partner");
  assert.equal(resolveActiveWorkspaceHref("/partner/programs", first), "/partner/programs");

  const ar = buildWorkspaceLinks("partner", partnerActor, dictionaries.ar, "ar");
  assert.equal(ar.find((l) => l.href === "/partner/support")?.label, "دعم الشركاء");
});

test("R3: workspace switchers exclude current workspace and respect capabilities", () => {
  const partnerSwitchers = buildWorkspaceSwitchers("partner", partnerActor, dictionaries.en, "en", false);
  assert.deepEqual(
    partnerSwitchers.map((s) => s.href),
    ["/parent"],
  );

  const multiPartnerSwitchers = buildWorkspaceSwitchers("partner", multiRoleActor, dictionaries.en, "en", false);
  assert.deepEqual(
    multiPartnerSwitchers.map((s) => s.href),
    ["/parent", "/admin"],
  );

  const publicSwitchers = buildWorkspaceSwitchers("parent", multiRoleActor, dictionaries.en, "en", true);
  assert.deepEqual(
    publicSwitchers.map((s) => s.href),
    ["/parent", "/partner", "/admin"],
  );

  const adminLinks = buildWorkspaceLinks("admin", multiRoleActor, dictionaries.en, "en");
  assert.ok(adminLinks.some((l) => l.href === "/admin/programs"));
  assert.ok(adminLinks.some((l) => l.href === "/admin/support"));
  assert.equal(adminLinks.some((l) => l.href === "/admin/bookings"), false);
});
