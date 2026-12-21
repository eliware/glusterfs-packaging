import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/line.mjs";

test("formats status fields with their configured values", () => {
  expect(
    method({
      state: "in_progress",
      stage: "package-build",
      percent: 50,
      eta: "2m",
      log: "12/15",
      run_id: "run-1",
      label: "lane",
    }),
  ).toBe("in_progress stage=package-build 50% eta=2m log=12/15 run=run-1 lane=lane");
});

test("uses fallback labels for missing status fields", () => {
  expect(method({})).toBe("unknown stage=github 0% eta=pending log=0/0 run=pending lane=unknown");
});

import formatStatusLineMoved from "../../src/conductor-status/line.mjs";
import formatStatusProgressMoved from "../../src/conductor-status/progress.mjs";
test("formats build status progress and complete status lines", () => {
  const report = {
    state: "in_progress",
    stage: "package-build",
    percent: 42,
    eta: "3m",
    log: "120/8533",
    run_id: "run-1",
    label: "epel10-stable",
  };
  expect(formatStatusProgressMoved(report)).toBe("42% eta=3m log=120/8533");
  expect(formatStatusLineMoved(report)).toBe(
    "in_progress stage=package-build 42% eta=3m log=120/8533 run=run-1 lane=epel10-stable",
  );
  expect(
    formatStatusProgressMoved({
      image_log: "12/40",
    }),
  ).toBe("image-log=12/40");
  expect(formatStatusProgressMoved({})).toBe("0% eta=pending log=0/0");
});
