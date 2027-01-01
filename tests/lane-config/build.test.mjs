import { test, expect } from "@jest/globals";
import buildLanes from "../../src/lane-config/build.mjs";
test("selects only stable and rolling EL10 RPMs without runtime targets", () => {
  const lanes = buildLanes({
    stableTag: "v11.2",
    sourceCommit: "stable",
    rollingCommit: "0123456789abcdef",
    date: "2027.01.01",
  });
  expect(lanes.map((l) => [l.id, l.sourceRef, l.packageVersion])).toEqual([
    ["epel10-stable", "v11.2", "11.2"],
    ["epel10-rolling", "devel", "2027.01.01-0.git0123456789ab"],
  ]);
  for (const lane of lanes) {
    expect(lane.format).toBe("rpm");
    expect(lane).not.toHaveProperty("imageTargets");
  }
});
test("can describe unselected lanes without fetching their sources", () => {
  const lanes = buildLanes({ date: "2027.01.01" });
  expect(lanes.every((lane) => !lane.sourceCommit)).toBe(true);
});
