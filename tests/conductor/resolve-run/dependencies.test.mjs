import { expect, test } from "@jest/globals";
import createResolveDependencies from "../../../src/conductor/resolve-run/dependencies.mjs";
import createConductorDefaults from "../../../src/conductor/dependencies/defaults.mjs";

test("allows run services to override defaults", () => {
  const replacement = () => {};
  expect(createResolveDependencies({ startConductorRun: replacement }).startConductorRun).toBe(
    replacement,
  );
});

test("uses distinct Snowflake identities across conductor generators", () => {
  const resolution = createResolveDependencies({});
  const conductor = createConductorDefaults();
  const ids = [
    resolution.createRunId(),
    resolution.createRequestId(),
    conductor.createRequestId(),
    conductor.createReservationId(),
  ];
  expect(ids.every((id) => /^\d+$/.test(id))).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
});
