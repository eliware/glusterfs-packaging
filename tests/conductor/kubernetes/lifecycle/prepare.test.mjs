import { test, expect, jest } from "@jest/globals";
import fn from "../../../../src/conductor/kubernetes/lifecycle/prepare.mjs";
test("rejects an invalid builder before copying packages", async () => {
  const make = jest.fn();
  await expect(
    fn({
      make,
      stage: async () => {
        throw Error("pin");
      },
    }),
  ).rejects.toThrow("pin");
  expect(make).not.toHaveBeenCalled();
});
