import { expect, test } from "@jest/globals";
import createResolveDependencies from "../../../src/conductor/resolve-run/dependencies.mjs";

test("allows run services to override defaults", () => {
  const replacement = () => {};
  expect(createResolveDependencies({ startConductorRun: replacement }).startConductorRun).toBe(
    replacement,
  );
});
