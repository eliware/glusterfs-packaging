import { expect, jest, test } from "@jest/globals";
import assignLaneBuilders from "../../../src/conductor/resolve-run/builders.mjs";

test("assigns each lane its matching builder image", () => {
  const lanes = [
    { format: "rpm", distribution: "el10" },
    { format: "deb", distribution: "debian" },
    { format: "deb", distribution: "ubuntu" },
  ];
  const env = jest.fn((name) => name);
  expect(assignLaneBuilders(lanes, env).map((lane) => lane.builderImage)).toEqual([
    "RPM_BUILDER_IMAGE",
    "DEBIAN_BUILDER_IMAGE",
    "UBUNTU_BUILDER_IMAGE",
  ]);
});
