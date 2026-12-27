import { test, expect } from "@jest/globals";
import catalogNeedsRepair from "../../../src/conductor/reconcile-catalog/needs-repair.mjs";

const validation = { generated: "current", checks: { package: { status: "passed" } } };

test("ignores generated timestamps when both validation records match", () => {
  expect(
    catalogNeedsRepair({
      catalog: { stable: { validation: { ...validation, generated: "old-catalog" } } },
      stable: { validation: { ...validation, generated: "old-stable" } },
      validation,
    }),
  ).toBe(false);
});

test("requests repair when either validation record differs or is absent", () => {
  expect(
    catalogNeedsRepair({
      catalog: { stable: { validation } },
      stable: { validation: { checks: {} } },
      validation,
    }),
  ).toBe(true);
  expect(catalogNeedsRepair({ catalog: {}, stable: {}, validation })).toBe(true);
});
