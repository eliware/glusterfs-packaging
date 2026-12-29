import { expect, test } from "@jest/globals";
import createRpmSmokeValidation from "../../../../src/package/smoke/install/validation.mjs";

test("creates the aggregate RPM validation record", () => {
  const results = [
    { id: "centos-stream-10", package_core: { status: "passed" } },
    { id: "rocky-10", package_core: { status: "passed" } },
  ];
  expect(
    createRpmSmokeValidation({
      conductorRunId: "run-1",
      results,
      generated: "2026-01-01T00:00:00Z",
    }),
  ).toEqual({
    run_id: "run-1",
    generated: "2026-01-01T00:00:00Z",
    required_baseline: "centos-stream-10",
    checks: {
      install: { status: "passed" },
      service_start: { status: "passed" },
      volume_create_mount: { status: "passed" },
      file_lifecycle: { status: "passed" },
      volume_unmount_delete: { status: "passed" },
      service_shutdown: { status: "passed" },
    },
    distributions: results,
  });
});

test("reports a failed installation", () => {
  expect(
    createRpmSmokeValidation({ results: [{ package_core: { status: "failed" } }] }).checks.install
      .status,
  ).toBe("failed");
});
