import { test, expect } from "@jest/globals";
import summarizePackages from "../../../../src/release/report/platform-data/packages-summary.mjs";

test("summarizes package rows and validation checks", () => {
  const summary = summarizePackages([
    {
      status: "fulfilled",
      source_commit: "short",
      build: { distribution: "debian", validation: { checks: { build: { status: "passed" } } } },
    },
    { status: "failed", build: { distribution: "ubuntu" } },
  ]);
  expect(summary.rows[0]).toMatchObject({ platformId: "debian", row: { format: "PACKAGE" } });
  expect(summary).toMatchObject({ passed: 1, total: 1 });
});
