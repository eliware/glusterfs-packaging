import { test, expect } from "@jest/globals";
import { EPEL_IMAGE_TARGETS } from "../../src/lane-config/targets.mjs";

test("defines the EPEL image targets", () => expect(EPEL_IMAGE_TARGETS.length).toBeGreaterThan(0));

import {
  test as m_src_lane_config_mjs_test,
  expect as m_src_lane_config_mjs_expect,
} from "@jest/globals";
import { default as m_src_lane_config_mjs_buildLanes } from "../../src/lane-config/build.mjs";
import { EPEL_IMAGE_TARGETS as m_src_lane_config_mjs_EPEL_IMAGE_TARGETS } from "../../src/lane-config/targets.mjs";
import { default as m_src_lane_config_mjs_hasRequiredImageFailure } from "../../src/lane-config/required-failure.mjs";
import { default as m_src_lane_config_mjs_imageTargetsForLane } from "../../src/lane-config/image-targets.mjs";
const m_src_lane_config_mjs_lanes = m_src_lane_config_mjs_buildLanes({
  stableTag: "v11.2",
  sourceCommit: "stable-source-commit",
  rollingCommit: "rolling-source-commit",
  date: "2026.08.18",
});
m_src_lane_config_mjs_test("defines all six stable and rolling package lanes", () => {
  m_src_lane_config_mjs_expect(m_src_lane_config_mjs_lanes.map((lane) => lane.id)).toEqual([
    "epel10-stable",
    "debian-stable",
    "ubuntu-stable",
    "epel10-rolling",
    "debian-rolling",
    "ubuntu-rolling",
  ]);
  m_src_lane_config_mjs_expect(
    m_src_lane_config_mjs_lanes.filter((lane) => lane.channel === "stable"),
  ).toHaveLength(3);
  m_src_lane_config_mjs_expect(
    m_src_lane_config_mjs_lanes.filter((lane) => lane.channel === "preview"),
  ).toHaveLength(3);
});
m_src_lane_config_mjs_test.each([
  ["epel10-stable", ["centos-stream", "rocky", "alma", "oracle"]],
  ["epel10-rolling", ["centos-stream", "rocky", "alma", "oracle"]],
  ["debian-stable", ["debian"]],
  ["debian-rolling", ["debian"]],
  ["ubuntu-stable", ["ubuntu"]],
  ["ubuntu-rolling", ["ubuntu"]],
])("maps %s to its supported image targets", (laneId, distributions) => {
  const lane = m_src_lane_config_mjs_lanes.find((entry) => entry.id === laneId);
  m_src_lane_config_mjs_expect(
    m_src_lane_config_mjs_imageTargetsForLane(lane).map(([distribution]) => distribution),
  ).toEqual(distributions);
});
m_src_lane_config_mjs_test("models EPEL image targets with required and optional policies", () => {
  m_src_lane_config_mjs_expect(m_src_lane_config_mjs_EPEL_IMAGE_TARGETS).toEqual([
    m_src_lane_config_mjs_expect.objectContaining({
      distribution: "centos-stream",
      required: true,
    }),
    m_src_lane_config_mjs_expect.objectContaining({
      distribution: "rocky",
      required: false,
    }),
    m_src_lane_config_mjs_expect.objectContaining({
      distribution: "alma",
      required: false,
    }),
    m_src_lane_config_mjs_expect.objectContaining({
      distribution: "oracle",
      required: false,
    }),
  ]);
  m_src_lane_config_mjs_expect(
    m_src_lane_config_mjs_buildLanes({
      stableTag: "v11.2",
      sourceCommit: "stable-source",
      rollingCommit: "rolling-source",
      date: "2026.08.29",
    }).find(({ id }) => id === "epel10-rolling").imageTargets,
  ).toBe(m_src_lane_config_mjs_EPEL_IMAGE_TARGETS);
});
m_src_lane_config_mjs_test("only required image failures force a failed run", () => {
  const lane = {
    imageTargets: m_src_lane_config_mjs_EPEL_IMAGE_TARGETS,
  };
  m_src_lane_config_mjs_expect(
    m_src_lane_config_mjs_hasRequiredImageFailure(lane, [
      {
        distribution: "rocky",
      },
    ]),
  ).toBe(false);
  m_src_lane_config_mjs_expect(
    m_src_lane_config_mjs_hasRequiredImageFailure(lane, [
      {
        distribution: "centos-stream",
      },
    ]),
  ).toBe(true);
});
