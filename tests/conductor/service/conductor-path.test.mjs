import { expect, test } from "@jest/globals";
import resolveConductorPath from "../../../src/conductor/service/conductor-path.mjs";

test("resolves an explicit conductor override before environment settings", () => {
  expect(
    resolveConductorPath({
      override: "/custom/conductor.mjs",
      environment: { CONDUCTOR_SERVICE_CONDUCTOR: "/env/conductor.mjs" },
      root: "/repo",
    }),
  ).toBe("/custom/conductor.mjs");
});

test("uses the environment setting or repository default", () => {
  expect(
    resolveConductorPath({
      environment: { CONDUCTOR_SERVICE_CONDUCTOR: "/env/c.mjs" },
      root: "/repo",
    }),
  ).toBe("/env/c.mjs");
  expect(resolveConductorPath({ environment: {}, root: "/repo" })).toBe("/repo/bin/conductor.mjs");
});
