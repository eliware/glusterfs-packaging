import { expect, test } from "@jest/globals";
import nextAttempt from "../../../src/conductor/package/next-attempt.mjs";
const lane = { id: "debian-stable", sourceCommit: "abc" };
const previous = { lane_id: lane.id, source_commit: lane.sourceCommit, attempt: 2 };
test("uses only the highest matching package attempt", () => {
  expect(nextAttempt(lane, {})).toBe(1);
  const package_failures = [
    previous,
    { ...previous, attempt: 1 },
    { ...previous, lane_id: "other", attempt: 9 },
    { ...previous, source_commit: "def", attempt: 8 },
  ];
  expect(nextAttempt(lane, { package_failures })).toBe(3);
  expect(
    nextAttempt(lane, {
      package_failures,
      package: { source_commit: "abc", build: { attempt: 4 } },
    }),
  ).toBe(5);
});
test.each([undefined, 0, "1", Number.MAX_SAFE_INTEGER])(
  "rejects an invalid saved attempt %j",
  (attempt) => {
    expect(() => nextAttempt(lane, { package_failures: [{ ...previous, attempt }] })).toThrow(
      "Invalid previous",
    );
  },
);
