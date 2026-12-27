import { expect, jest, test } from "@jest/globals";
import createConductorStatusReporter from "../../../src/conductor/status/reporter.mjs";

test("reads, filters, sorts, and prints status reports", async () => {
  const values = {
    "a.json": { sort_key: "b", state: "queued", label: "B" },
    "b.json": {
      sort_key: "a",
      state: "in_progress",
      label: "A",
      log_file: "/status/run.log",
    },
    "done.json": { sort_key: "c", state: "success", label: "Done" },
  };
  const readDirectory = jest.fn(async () => Object.keys(values));
  const read = jest.fn(async (file) =>
    file === "/status/run.log" ? "one\n\ntwo\n" : JSON.stringify(values[file.split("/").at(-1)]),
  );
  const log = jest.fn();
  const printSeparator = jest.fn();
  const report = createConductorStatusReporter({
    directory: "/status",
    log,
    readDirectory,
    read,
    printSeparator,
  });
  await report();
  expect(log).toHaveBeenNthCalledWith(1, "status report");
  expect(log).toHaveBeenNthCalledWith(2, expect.stringContaining("lane=A"));
  expect(log).toHaveBeenNthCalledWith(2, expect.stringContaining("log=2"));
  expect(log).toHaveBeenNthCalledWith(3, expect.stringContaining("lane=B"));
  expect(log).not.toHaveBeenCalledWith(expect.stringContaining("Done"));
  expect(printSeparator).toHaveBeenCalledWith("====================================");
});

test("ignores unreadable report directories and empty visible results", async () => {
  const log = jest.fn();
  const printSeparator = jest.fn();
  await createConductorStatusReporter({
    directory: "/missing",
    log,
    readDirectory: async () => {
      throw new Error("missing");
    },
    printSeparator,
  })();
  await createConductorStatusReporter({
    directory: "/status",
    log,
    readDirectory: async () => ["done.json", "note.txt"],
    read: async () => JSON.stringify({ state: "success" }),
    printSeparator,
  })();
  expect(log).not.toHaveBeenCalled();
  expect(printSeparator).not.toHaveBeenCalled();
});

test("keeps report output when a log file cannot be read", async () => {
  const log = jest.fn();
  await createConductorStatusReporter({
    directory: "/status",
    log,
    readDirectory: async () => ["a.json"],
    read: async (file) => {
      if (file === "/missing.log") throw new Error("missing log");
      return JSON.stringify({ state: "failure", label: "A", log_file: "/missing.log" });
    },
    printSeparator: jest.fn(),
  })();
  expect(log).toHaveBeenCalledWith(expect.stringContaining("lane=A"));
});
