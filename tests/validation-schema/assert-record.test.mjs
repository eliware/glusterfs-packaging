import { test, expect } from "@jest/globals";
import method from "../../src/validation-schema/assert-record.mjs";
import { PACKAGE_CHECKS } from "../../src/validation-schema/checks.mjs";

test("exposes the validation record method", () => expect(typeof method).toBe("function"));

const recordFor = (coreField, requiredChecks) => ({
  stage: "smoke-test",
  checks: Object.fromEntries(requiredChecks.map((check) => [check, { status: "passed" }])),
  distributions: [{ [coreField]: { status: "passed" } }],
});

test.each([null, "record", 3])("rejects a missing or non-object record: %s", (record) => {
  expect(() => method(record, { coreField: "package_core", label: "package" })).toThrow(
    "package validation record is missing",
  );
});

test.each([undefined, null, []])("rejects invalid checks: %s", (checks) => {
  expect(() =>
    method({ checks, distributions: [{}] }, { coreField: "package_core", label: "pkg" }),
  ).toThrow("pkg validation checks must be an object");
});

test.each(["missing", "failed"])("rejects required package check status %s", (status) => {
  const record = recordFor("package_core", PACKAGE_CHECKS);
  if (status === "missing") delete record.checks.package_identity;
  else record.checks.package_identity.status = "failed";
  expect(() => method(record, { coreField: "package_core", label: "pkg" })).toThrow(
    "pkg validation check failed or is missing: package_identity",
  );
});

test("rejects records without distribution results", () => {
  const record = recordFor("package_core", PACKAGE_CHECKS);
  record.distributions = [];
  expect(() => method(record, { coreField: "package_core", label: "pkg" })).toThrow(
    "pkg validation has no distribution results",
  );
});

test("treats non-array distribution values as empty", () => {
  const record = recordFor("package_core", PACKAGE_CHECKS);
  record.distributions = {};
  expect(() => method(record, { coreField: "package_core", label: "pkg" })).toThrow(
    "pkg validation has no distribution results",
  );
});

test("rejects a distribution whose core validation failed", () => {
  const record = recordFor("package_core", PACKAGE_CHECKS);
  record.distributions.push({ package_core: { status: "failed" } });
  expect(() => method(record, { coreField: "package_core", label: "pkg" })).toThrow(
    "pkg core validation did not pass for every distribution",
  );
});
test.each([undefined, "install"])("rejects an invalid stage %s", (stage) => {
  expect(() =>
    method(
      { ...recordFor("package_core", PACKAGE_CHECKS), stage },
      { coreField: "package_core", label: "package" },
    ),
  ).toThrow("smoke-test");
});
test("requires the package header check", () => {
  const record = recordFor("package_core", PACKAGE_CHECKS);
  delete record.checks.package_headers;
  expect(() => method(record, { coreField: "package_core", label: "package" })).toThrow(
    /package_headers/,
  );
});
test("accepts complete package validation", () => {
  const record = recordFor("package_core", PACKAGE_CHECKS);
  expect(method(record, { coreField: "package_core", label: "package" })).toBe(record);
});
