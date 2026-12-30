import { expect, test } from "@jest/globals";
import configLabels from "../../../../src/conductor/image/inspect/config.mjs";
test("checks the label values from the OCI config", () => {
  const config = JSON.stringify({
    os: "linux",
    architecture: "amd64",
    config: { Labels: { rev: "a" } },
  });
  expect(configLabels(config, { rev: "a" })).toEqual({ rev: "a" });
  expect(() => configLabels(config, { rev: "b" })).toThrow("rev");
  expect(() => configLabels("invalid")).toThrow("inspected");
});
