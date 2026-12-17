import test from "node:test";
import assert from "node:assert/strict";
import {
  changeRoleSchema,
  createAdminSchema,
  listUsersQuerySchema,
  updateSettingsSchema,
} from "./superAdmin.validation.js";

test("createAdminSchema enforces password strength and allowed roles", () => {
  const base = { fullName: "Ada Lovelace", email: "ADA@Example.com", role: "admin" as const };
  const ok = createAdminSchema.safeParse({ ...base, password: "Passw0rdOK" });
  assert.equal(ok.success, true);
  assert.equal(ok.success && ok.data.email, "ada@example.com");

  assert.equal(createAdminSchema.safeParse({ ...base, password: "short1" }).success, false);
  assert.equal(createAdminSchema.safeParse({ ...base, password: "nodigitshere" }).success, false);
  assert.equal(
    createAdminSchema.safeParse({ ...base, password: "Passw0rdOK", role: "worker" }).success,
    false,
  );
});

test("changeRoleSchema only accepts admin tiers", () => {
  assert.equal(changeRoleSchema.safeParse({ role: "superAdmin" }).success, true);
  assert.equal(changeRoleSchema.safeParse({ role: "employer" }).success, false);
});

test("listUsersQuerySchema applies defaults and caps page size", () => {
  const parsed = listUsersQuerySchema.parse({});
  assert.equal(parsed.page, 1);
  assert.equal(parsed.limit, 10);
  assert.equal(parsed.sortBy, "createdAt");
  assert.equal(listUsersQuerySchema.safeParse({ limit: "500" }).success, false);
});

test("updateSettingsSchema rejects empty and unknown payloads", () => {
  assert.equal(updateSettingsSchema.safeParse({}).success, false);
  assert.equal(updateSettingsSchema.safeParse({ nope: true }).success, false);
  assert.equal(updateSettingsSchema.safeParse({ maintenanceMode: true }).success, true);
  assert.equal(updateSettingsSchema.safeParse({ supportEmail: "" }).success, true);
});
