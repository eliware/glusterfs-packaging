import { expect, jest, test } from "@jest/globals";
import summarize from "../../../../src/conductor/complete/lane/summary.mjs";
test("reports each lane and retains stable success when rolling fails", () => {
  const log = jest.fn(),
    lanes = [{ id: "stable" }, { id: "rolling" }];
  const ok = (status, changed) => ({ status: "fulfilled", value: { status, changed } });
  expect(summarize({ lanes, log, results: [ok("published", true), { status: "rejected" }] })).toBe(
    true,
  );
  expect(log).toHaveBeenCalledWith("lane summary", "stable=published rolling=failed");
  expect(summarize({ lanes, log, results: [ok("published", false), ok("dry-run", false)] })).toBe(
    false,
  );
  expect(log).toHaveBeenCalledWith("lane summary", "stable=unchanged rolling=dry-run");
});
