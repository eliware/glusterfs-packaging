import { expect, test } from "@jest/globals";
import createDebSmokeValidation from "../../../../src/package/smoke/install-deb/validation.mjs";

const { createValidation, targets } = createDebSmokeValidation();

test("defines the supported DEB smoke targets", () => {
  expect(targets).toEqual({
    "debian-bookworm": { label: "Debian 12 (bookworm)", image: "debian:12-slim" },
    "ubuntu-noble": { label: "Ubuntu 24.04 (noble)", image: "ubuntu:24.04" },
  });
});

test.each(["passed", "failed"])("creates a %s validation record", (status) => {
  const result = { id: "debian-bookworm", package_core: { status } };
  expect(
    createValidation({
      conductorRunId: "run-1",
      result,
      status,
      generated: "2026-01-01T00:00:00.000Z",
    }),
  ).toEqual({
    run_id: "run-1",
    generated: "2026-01-01T00:00:00.000Z",
    package_format: "deb",
    repository_integrity: {
      status: "not-tested",
      detail: "verified by the conductor after publication",
    },
    provenance_verification: {
      status: "not-tested",
      detail: "generated and verified by the conductor after publication",
    },
    checks: Object.fromEntries(
      [
        "install",
        "service_start",
        "volume_create_mount",
        "file_lifecycle",
        "volume_unmount_delete",
        "service_shutdown",
      ].map((name) => [name, { status }]),
    ),
    distributions: [result],
  });
});
