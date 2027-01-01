import { test, expect } from "@jest/globals";
import formatStatusLine from "../../src/conductor-status/line.mjs";

test("formats status fields with their configured values", () => {
  expect(
    formatStatusLine({
      state: "in_progress",
      stage: "package-build",
      percent: 50,
      eta: "2m",
      log: "12/15",
      run_id: "run-1",
      label: "epel10-stable",
    }),
  ).toBe("in_progress stage=package-build 50% eta=2m log=12/15 run=run-1 lane=epel10-stable");
});

test("uses fallback labels for missing status fields", () => {
  expect(formatStatusLine({})).toBe(
    "unknown stage=github 0% eta=pending log=0/0 run=pending lane=unknown",
  );
});
