import { test, expect } from "@jest/globals";
import runIdentifiers from "../../../src/conductor/resolve-run/identifiers.mjs";
import identifiers from "../../../src/conductor/identifiers.mjs";
test("uses distinct Snowflake identities across conductor generators", () => {
  const resolution = runIdentifiers();
  const conductor = identifiers();
  const ids = [
    resolution.createRunId(),
    resolution.createRequestId(),
    conductor.createRequestId(),
    conductor.createReservationId(),
  ];
  expect(ids.every((id) => /^\d+$/.test(id))).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
});
