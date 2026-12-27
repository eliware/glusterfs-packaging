import { test, expect } from "@jest/globals";
import collectPlatformImages from "../../../../src/release/report/platform-data/images.mjs";

test("collects supported image rows and their validation checks", () => {
  const result = collectPlatformImages({
    build: { channel: "stable" },
    images: {
      wrapped: {
        distribution: "ubuntu",
        result: {
          image: "ghcr.io/eliware/gluster",
          container_validation: { checks: { smoke: { status: "passed" } } },
        },
      },
      direct: {
        distribution: "debian",
        image: "ghcr.io/eliware/debian",
        container_validation: { checks: { install: { status: "passed" } } },
      },
      ignored: { distribution: "unsupported" },
    },
  });
  expect(result.rows.map(({ platformId }) => platformId)).toEqual(["ubuntu", "debian"]);
  expect(result).toMatchObject({ passed: 2, total: 2 });
});

test("returns empty rows and counts when no images exist", () => {
  expect(collectPlatformImages({})).toEqual({ rows: [], passed: 0, total: 0 });
  expect(
    collectPlatformImages({
      images: { app: { distribution: "debian", image: "ghcr.io/eliware/debian" } },
    }).rows,
  ).toHaveLength(1);
});
