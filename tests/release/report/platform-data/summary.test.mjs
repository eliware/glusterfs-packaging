import { expect, test } from "@jest/globals";
import summarizePlatformResults from "../../../../src/release/report/platform-data/summary.mjs";

const packages = { passed: 2, total: 3 };
const images = { passed: 1, total: 2, rows: [{ id: "ubuntu" }] };

test("summarizes successful releases and their versions", () => {
  expect(
    summarizePlatformResults(
      [
        {
          status: "fulfilled",
          build: {
            package_format: "deb",
            channel: "stable",
            version: "15.2.0",
            source_commit: "12345678901234567890",
          },
        },
      ],
      { packages, images },
    ),
  ).toEqual({
    versions: ["stable 15.2.0"],
    commits: ["123456789012"],
    validation: { passed: 3, total: 5 },
    successful: 1,
    partial: 0,
    failed: false,
    packageCount: 1,
    images: 1,
    status: "✓ PASSED · VALIDATION",
    statusColor: "#55d68a",
    reportStatus: "certified",
  });
});

test("summarizes partial and failed releases", () => {
  expect(
    summarizePlatformResults(
      [{ status: "fulfilled", value: { status: "partial" } }, { status: "rejected" }],
      { packages, images, publicationValidationFailed: false },
    ),
  ).toMatchObject({
    successful: 0,
    partial: 1,
    failed: true,
    packageCount: 0,
    status: "✕ VALIDATION FAILED",
    statusColor: "#ef6b73",
    reportStatus: "attention",
  });
});
test("applies publication validation failures without lane failures", () => {
  expect(
    summarizePlatformResults([{ status: "fulfilled" }], {
      packages,
      images,
      publicationValidationFailed: true,
    }),
  ).toMatchObject({ failed: true, reportStatus: "attention" });
});

test("marks a partial release without reporting a validation failure", () => {
  expect(summarizePlatformResults([{ status: "partial" }], { packages, images })).toMatchObject({
    failed: false,
    partial: 1,
    status: "⚠ PARTIAL SUCCESS",
    statusColor: "#f5c451",
    reportStatus: "partial_success",
  });
});
