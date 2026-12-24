import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_ACTIVITY_VALUES,
  classifyActivitySubmitError,
  parseDubaiLocalToIso,
  validateActivityDraft,
} from "../src/lib/activity-form";
import { RequestError } from "../src/lib/http";

const NOW_MS = Date.parse("2030-05-01T08:00:00Z");

test("validateActivityDraft rejects blank cutoff and policy with field-level EN/AR errors", () => {
  const en = validateActivityDraft(
    {
      ...EMPTY_ACTIVITY_VALUES,
      providerId: "11111111-1111-4111-8111-111111111111",
      title: "Junior Robotics",
      description: "Hands-on robotics session for children.",
      area: "Al Quoz",
      minAge: "6",
      maxAge: "12",
      price: "150",
      capacity: "10",
      startsAt: "2030-06-01T10:00",
      cutoffAt: "",
      policy: "",
    },
    { locale: "en", requireBranch: false, admin: false, nowMs: NOW_MS },
  );
  assert.equal(en.ok, false);
  if (!en.ok) {
    assert.ok(en.fieldErrors.cutoffAt);
    assert.ok(en.fieldErrors.policy);
    assert.equal(en.fieldErrors.title, undefined);
  }

  const ar = validateActivityDraft(
    {
      ...EMPTY_ACTIVITY_VALUES,
      providerId: "11111111-1111-4111-8111-111111111111",
      title: "نادي الروبوتات",
      description: "جلسة تعليمية عملية للأطفال في دبي.",
      area: "القوز",
      minAge: "6",
      maxAge: "12",
      price: "150",
      capacity: "10",
      startsAt: "2030-06-01T10:00",
      cutoffAt: "",
      policy: "قصير",
    },
    { locale: "ar", requireBranch: false, admin: false, nowMs: NOW_MS },
  );
  assert.equal(ar.ok, false);
  if (!ar.ok) {
    assert.match(ar.fieldErrors.cutoffAt ?? "", /طلبات/);
    assert.match(ar.fieldErrors.policy ?? "", /10 أحرف/);
  }
});

test("validateActivityDraft enforces Dubai time, midnight, age order, integer fils and branch", () => {
  assert.equal(parseDubaiLocalToIso("2030-06-01T00:00"), "2030-05-31T20:00:00.000Z");
  assert.equal(parseDubaiLocalToIso("2026-02-30T10:00"), null);

  const invalid = validateActivityDraft(
    {
      ...EMPTY_ACTIVITY_VALUES,
      providerId: "11111111-1111-4111-8111-111111111111",
      branchId: "",
      title: "Art Club",
      description: "Creative painting class for kids.",
      area: "Jumeirah",
      minAge: "10",
      maxAge: "5",
      price: "0",
      capacity: "0",
      startsAt: "2030-06-01T00:00",
      cutoffAt: "2030-06-01T00:00",
      policy: "Full refund 24 hours before session start.",
    },
    { locale: "en", requireBranch: true, admin: false, nowMs: NOW_MS },
  );
  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.ok(invalid.fieldErrors.branchId);
    assert.ok(invalid.fieldErrors.maxAge);
    assert.ok(invalid.fieldErrors.price);
    assert.ok(invalid.fieldErrors.capacity);
    assert.ok(invalid.fieldErrors.cutoffAt);
  }

  const valid = validateActivityDraft(
    {
      ...EMPTY_ACTIVITY_VALUES,
      providerId: "11111111-1111-4111-8111-111111111111",
      branchId: "22222222-2222-4222-8222-222222222222",
      title: "Midnight-Boundary Camp",
      description: "Morning camp with Dubai midnight cutoff.",
      area: "Downtown Dubai",
      minAge: "5",
      maxAge: "10",
      price: "125.50",
      capacity: "12",
      startsAt: "2030-06-01T09:00",
      cutoffAt: "2030-06-01T00:00",
      policy: "Full refund up to 24 hours before the session.",
      published: true,
    },
    { locale: "en", requireBranch: true, admin: false, nowMs: NOW_MS },
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.payload.priceFils, 12550);
    assert.equal(valid.payload.cutoffAt, "2030-05-31T20:00:00.000Z");
    assert.equal(valid.payload.startsAt, "2030-06-01T05:00:00.000Z");
    // Non-admins cannot publish on creation.
    assert.equal(valid.payload.published, false);
  }
});

test("classifyActivitySubmitError separates validation, auth, access, conflict and retryable service errors", () => {
  const val = classifyActivitySubmitError(
    new RequestError(422, "Validation failed", { cutoffAt: "Request cutoff must be in the future.", priceFils: "Invalid price." }),
    "en",
  );
  assert.equal(val.kind, "validation");
  assert.equal(val.retryable, false);
  assert.equal(val.fieldErrors.cutoffAt, "Request cutoff must be in the future.");
  assert.equal(val.fieldErrors.price, "Invalid price.");

  assert.equal(classifyActivitySubmitError(new RequestError(401, "Sign in"), "en").kind, "auth");
  assert.equal(classifyActivitySubmitError(new RequestError(403, "Forbidden"), "en").kind, "access");
  assert.equal(classifyActivitySubmitError(new RequestError(409, "Conflict"), "en").kind, "conflict");
  const svc = classifyActivitySubmitError(new RequestError(503, "Down"), "en");
  assert.equal(svc.kind, "service");
  assert.equal(svc.retryable, true);
});
