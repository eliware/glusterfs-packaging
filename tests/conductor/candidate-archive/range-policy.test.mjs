import { expect, test } from "@jest/globals";
import assertNonOverlappingRange from "../../../src/conductor/candidate-archive/range-policy.mjs";

test("accepts disjoint and touching local ranges", () => {
  expect(() =>
    assertNonOverlappingRange(
      [
        [0, 10],
        [10, 20],
      ],
      20,
      30,
    ),
  ).not.toThrow();
});

test.each([
  [5, 15],
  [0, 1],
  [9, 11],
])("rejects an overlapping local range from %s to %s", (start, end) => {
  expect(() => assertNonOverlappingRange([[0, 10]], start, end)).toThrow(
    "candidate archive local entries overlap",
  );
});
