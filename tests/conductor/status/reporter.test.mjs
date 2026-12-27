import { expect, jest, test } from "@jest/globals";
import createConductorStatusReporter from "../../../src/conductor/status/reporter.mjs";

test("filters and sorts loaded reports before formatting output", async () => {
  const log = jest.fn();
  const printSeparator = jest.fn();
  const readReports = jest.fn(async () => [
    { sort_key: "b", state: "queued", label: "B" },
    { sort_key: "a", state: "in_progress", label: "A", log: "2" },
    { sort_key: "c", state: "success", label: "Done" },
  ]);
  await createConductorStatusReporter({ directory: "/status", log, printSeparator, readReports })();
  expect(readReports).toHaveBeenCalledWith({ directory: "/status" });
  expect(log).toHaveBeenNthCalledWith(1, "status report");
  expect(log).toHaveBeenNthCalledWith(2, expect.stringContaining("lane=A"));
  expect(log).toHaveBeenNthCalledWith(3, expect.stringContaining("lane=B"));
  expect(log).not.toHaveBeenCalledWith(expect.stringContaining("Done"));
  expect(printSeparator).toHaveBeenCalledWith("====================================");
});

test("prints nothing when no reports remain visible", async () => {
  const log = jest.fn();
  const printSeparator = jest.fn();
  await createConductorStatusReporter({
    directory: "/status",
    log,
    printSeparator,
    readReports: async () => [],
  })();
  expect(log).not.toHaveBeenCalled();
  expect(printSeparator).not.toHaveBeenCalled();
});
