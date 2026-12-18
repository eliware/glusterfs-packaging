import { METADATA_VERSION } from "../../../src/metadata/version/value.mjs";
import { afterEach, expect, jest, test } from "@jest/globals";
import buildReleaseReportModel from "../../../src/release/report/model.mjs";

afterEach(() => jest.useRealTimers());

test("summarizes successful, partial, and failed lanes", () => {
  const model = buildReleaseReportModel({
    runId: "run-1",
    baseUrl: "https://example.test",
    results: [
      { status: "published", build: { package_format: "deb", distribution: "debian" } },
      { status: "partial", build: { package_format: "deb", distribution: "ubuntu" } },
      { status: "failed", id: "epel10-stable" },
    ],
  });
  expect(model).toMatchObject({
    successful: 1,
    partial: 1,
    packageCount: 1,
    images: 0,
    status: "✕ VALIDATION FAILED",
    statusColor: "#ef6b73",
    cardUrl: "https://example.test/metadata/runs/run-1/release-card.png",
  });
  jest.useFakeTimers().setSystemTime(new Date("2026-12-15T12:00:00Z"));
  expect(model.createReport()).toMatchObject({
    metadata_version: METADATA_VERSION,
    run_id: "run-1",
    generated: "2026-12-15T12:00:00.000Z",
    status: "attention",
    lanes_successful: 1,
    lanes_total: 3,
    package_lanes: 1,
    image_count: 0,
    card: { report: "https://example.test/metadata/runs/run-1/release-report.json" },
  });
});

test("distinguishes partial and certified reports", () => {
  const input = { runId: "run", baseUrl: "https://example.test" };
  const partial = buildReleaseReportModel({ ...input, results: [{ status: "partial" }] });
  expect(partial.status).toBe("⚠ PARTIAL SUCCESS");
  expect(partial.createReport().status).toBe("partial_success");
  const certified = buildReleaseReportModel({ ...input, results: [] });
  expect(certified.status).toBe("✓ PASSED · VALIDATION");
  expect(certified.createReport().status).toBe("certified");
});
