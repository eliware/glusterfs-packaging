import { test, expect } from "@jest/globals";
import method from "../../src/validation-schema/mark-publication-verified.mjs";

test("marks a record and every distribution as verified", () => {
  const record = { distributions: [{ name: "debian" }, { name: "ubuntu" }] };
  const verified = method(record, "signature checks passed");
  expect(verified).toEqual({
    distributions: [
      {
        name: "debian",
        repository_integrity: { status: "passed", detail: "signature checks passed" },
        provenance_verification: {
          status: "passed",
          detail: "provenance generated, signed, and independently verified",
        },
      },
      {
        name: "ubuntu",
        repository_integrity: { status: "passed", detail: "signature checks passed" },
        provenance_verification: {
          status: "passed",
          detail: "provenance generated, signed, and independently verified",
        },
      },
    ],
    repository_integrity: { status: "passed", detail: "signature checks passed" },
    provenance_verification: {
      status: "passed",
      detail: "provenance generated, signed, and independently verified",
    },
  });
  expect(record.repository_integrity).toBeUndefined();
});

test("uses default details and empty distributions when values are absent", () => {
  const verified = method({ distributions: null }, "");
  expect(verified.repository_integrity.detail).toBe(
    "published metadata and artifact signatures verified",
  );
  expect(verified.distributions).toEqual([]);
});
