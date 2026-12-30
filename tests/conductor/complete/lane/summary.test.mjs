import { expect, jest, test } from "@jest/globals";
import summarizeLanes from "../../../../src/conductor/complete/lane/summary.mjs";

test("logs lane outcomes and reports rejected or required image failures", () => {
  const log = jest.fn();
  const lanes = [{ id: "rpm" }, { id: "deb" }];
  expect(
    summarizeLanes({
      results: [
        { status: "fulfilled", value: { images: { el10: {} }, image_failures: [] } },
        { status: "rejected", reason: new Error("failed") },
      ],
      lanes,
      hasRequiredImageFailure: () => false,
      log,
    }),
  ).toBe(true);
  expect(log).toHaveBeenCalledTimes(2);
  expect(
    summarizeLanes({
      results: [
        { status: "fulfilled", value: { status: "partial", images: {}, image_failures: [] } },
      ],
      lanes: [lanes[0]],
      hasRequiredImageFailure: () => false,
      log,
    }),
  ).toBe(false);
});
