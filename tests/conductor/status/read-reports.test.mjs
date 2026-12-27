import { expect, jest, test } from "@jest/globals";
import readStatusReports from "../../../src/conductor/status/read-reports.mjs";

test("reads JSON status files and adds nonempty log line counts", async () => {
  const readDirectory = jest.fn(async () => ["a.json", "notes.txt"]);
  const read = jest.fn(async (file) =>
    file === "/status/run.log"
      ? "one\n\ntwo\n"
      : JSON.stringify({ state: "in_progress", log_file: "/status/run.log" }),
  );
  await expect(readStatusReports({ directory: "/status", readDirectory, read })).resolves.toEqual([
    { state: "in_progress", log_file: "/status/run.log", log: "2" },
  ]);
  expect(readDirectory).toHaveBeenCalledWith("/status");
});

test("keeps reports when log files are missing and ignores directory errors", async () => {
  await expect(
    readStatusReports({
      directory: "/status",
      readDirectory: async () => ["a.json"],
      read: async (file) => {
        if (file === "/missing.log") throw new Error("missing");
        return JSON.stringify({ state: "failure", log_file: "/missing.log" });
      },
    }),
  ).resolves.toEqual([{ state: "failure", log_file: "/missing.log" }]);
  await expect(
    readStatusReports({
      directory: "/missing",
      readDirectory: async () => {
        throw new Error();
      },
    }),
  ).resolves.toEqual([]);
});

test("returns no report list when a status file has invalid JSON", async () => {
  const read = jest.fn(async () => "invalid");
  await expect(
    readStatusReports({ directory: "/status", readDirectory: async () => ["a.json"], read }),
  ).resolves.toEqual([]);
});

test("returns status files without log paths", async () => {
  await expect(
    readStatusReports({
      directory: "/status",
      readDirectory: async () => ["a.json"],
      read: async () => JSON.stringify({ state: "queued" }),
    }),
  ).resolves.toEqual([{ state: "queued" }]);
});
