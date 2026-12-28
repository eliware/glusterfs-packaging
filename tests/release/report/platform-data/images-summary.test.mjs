import { test, expect } from "@jest/globals";
import summarizeImages from "../../../../src/release/report/platform-data/images-summary.mjs";

test("summarizes image rows and validation checks", () => {
  const summary = summarizeImages([
    {
      status: "fulfilled",
      images: {
        image: {
          distribution: "debian",
          package_candidate: "checkpoint-candidate",
          base_image: "debian:12",
          version: "checkpoint-version",
          result: {
            image: "",
            version: "",
            container_validation: { checks: { smoke: { status: "passed" } } },
          },
        },
      },
    },
  ]);
  expect(summary.rows[0]).toMatchObject({
    platformId: "debian",
    row: { image: "unknown image", package_candidate: "checkpoint-candidate", url: "" },
  });
  expect(summary).toMatchObject({ passed: 1, total: 1 });
});
