import { test, expect } from "@jest/globals";
import fn from "../../../src/write/catalog/settings.mjs";
test("uses package records for both channels", () => {
  for (const channel of [undefined, "preview"])
    expect(fn({ args: new Map([["channel", channel]]), required: (k) => k })).toEqual({
      candidate: "candidate",
      channel: channel || "stable",
      output: "output",
      packageOnly: true,
      root: undefined,
    });
});
