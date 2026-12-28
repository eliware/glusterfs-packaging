import { expect, jest, test } from "@jest/globals";
import createCatalogValidation from "../../../src/conductor/reconcile-catalog/validation.mjs";
import { PACKAGE_CHECKS } from "../../../src/validation-schema/checks.mjs";

test("combines distributions and keeps the last record for each ID", () => {
  jest.useFakeTimers();
  try {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const first = { id: "centos-stream-10", package_core: { status: "passed" }, revision: 1 };
    const last = { ...first, revision: 2 };
    const distributionIds = [
      "centos-stream-10",
      "rocky-10",
      "almalinux-10",
      "oracle-linux-10",
      "debian-bookworm",
      "ubuntu-noble",
    ];
    const otherDistributions = distributionIds
      .filter((id) => id !== first.id)
      .map((id) => ({ id, package_core: { status: "passed" } }));
    const input = (distributions) => ({
      checks: Object.fromEntries(PACKAGE_CHECKS.map((check) => [check, { status: "passed" }])),
      repository_integrity: { status: "passed" },
      provenance_verification: { status: "passed" },
      distributions,
    });
    expect(
      createCatalogValidation({
        metadataVersion: 1,
        validations: [input([first, ...otherDistributions]), input([last])],
      }),
    ).toEqual({
      metadata_version: 1,
      generated: "2026-01-01T00:00:00.000Z",
      package_format: "multi-platform",
      repository_integrity: {
        status: "passed",
        detail: "stable RPM and DEB repository validations reconciled",
      },
      provenance_verification: {
        status: "passed",
        detail: "stable RPM and DEB provenance validations reconciled",
      },
      distributions: [last, ...otherDistributions],
    });
  } finally {
    jest.useRealTimers();
  }
});

test("fails reconciliation when one required distribution is missing", () => {
  const distributionIds = [
    "centos-stream-10",
    "rocky-10",
    "almalinux-10",
    "oracle-linux-10",
    "debian-bookworm",
    "ubuntu-noble",
  ];
  const validation = {
    checks: Object.fromEntries(PACKAGE_CHECKS.map((check) => [check, { status: "passed" }])),
    repository_integrity: { status: "passed" },
    provenance_verification: { status: "passed" },
    distributions: distributionIds
      .filter((id) => id !== "ubuntu-noble")
      .map((id) => ({ id, package_core: { status: "passed" } })),
  };
  const result = createCatalogValidation({ metadataVersion: 1, validations: [validation] });
  expect(result.repository_integrity.status).toBe("failed");
  expect(result.provenance_verification.status).toBe("failed");
});

test.each([
  { repository_integrity: { status: "failed" }, provenance_verification: { status: "passed" } },
  { repository_integrity: { status: "passed" } },
  {
    repository_integrity: { status: "passed" },
    provenance_verification: { status: "passed" },
    distributions: [{ id: "debian" }],
  },
])("marks incomplete or failed validation as failed", (validation) => {
  const result = createCatalogValidation({ metadataVersion: 1, validations: [validation] });
  expect(result.repository_integrity.status).toBe("failed");
  expect(result.provenance_verification.status).toBe("failed");
});
