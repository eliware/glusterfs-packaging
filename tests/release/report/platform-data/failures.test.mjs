import { test, expect } from "@jest/globals";
import collectPlatformFailures from "../../../../src/release/report/platform-data/failures.mjs";

test("maps lane failures to known platforms and falls back for unknown lanes", () => {
  expect(
    collectPlatformFailures({ id: "debian-stable", status: "rejected", error: "failed" }),
  ).toEqual([{ platformId: "debian", message: "failed" }]);
  expect(collectPlatformFailures({ id: "epel10-stable", status: "failed" })).toEqual([
    { platformId: "centos-stream", message: "lane failed" },
  ]);
  expect(collectPlatformFailures({ status: "failed" })).toEqual([
    { platformId: "centos-stream", message: "lane failed" },
  ]);
});

test("collects image failures with default details and platform fallback", () => {
  expect(
    collectPlatformFailures({
      status: "partial",
      image_failures: [{ distribution: "rocky", error: "image failed" }, { distribution: "other" }],
    }),
  ).toEqual([
    { platformId: "rocky", message: "rocky: image failed" },
    { platformId: "centos-stream", message: "other: image target failed" },
  ]);
});
