import { METADATA_VERSION } from "../../../src/metadata/version/value.mjs";
import { expect, test } from "@jest/globals";
import createReleaseReportDocument from "../../../src/release/report/document.mjs";

test("builds the persisted release report document", () => {
  const data = {
    platforms: [{ id: "debian" }],
    versions: ["stable 11.2"],
    commits: ["abcdef"],
    validation: { passed: 2, total: 2 },
  };
  const document = createReleaseReportDocument({
    runId: "run-1",
    results: [{ status: "published" }, { status: "failed" }],
    baseUrl: "https://example.test",
    data,
    successful: 1,
    packageCount: 1,
    images: 1,
    status: "attention",
    now: () => new Date("2026-12-15T12:00:00Z"),
  });
  expect(document).toMatchObject({
    metadata_version: METADATA_VERSION,
    run_id: "run-1",
    generated: "2026-12-15T12:00:00.000Z",
    status: "attention",
    lanes_successful: 1,
    lanes_total: 2,
    package_lanes: 1,
    image_count: 1,
    platforms: data.platforms,
    versions: data.versions,
    source_commits: data.commits,
    validation: data.validation,
    card: {
      png: "https://example.test/metadata/runs/run-1/release-card.png",
      latest: "https://example.test/metadata/latest-release-card.png",
      report: "https://example.test/metadata/runs/run-1/release-report.json",
      width: 1200,
      height: 630,
      type: "image/png",
    },
  });
});
