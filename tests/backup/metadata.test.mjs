import { expect, jest, test } from "@jest/globals";
import createBackupMetadata from "../../src/backup/metadata.mjs";

test("collects the host name and backup time", () => {
  const environment = jest.fn((_name, fallback) => fallback);
  expect(
    createBackupMetadata({ environment, now: () => new Date("2026-12-27T00:00:00Z") }),
  ).toEqual({
    hostname: "unknown",
    createdAt: "2026-12-27T00:00:00.000Z",
  });
  expect(environment).toHaveBeenCalledWith("HOSTNAME", "unknown");
});

test("uses the current time when no clock is supplied", () => {
  expect(createBackupMetadata({ environment: () => "host" }).createdAt).toMatch(
    /^\d{4}-\d{2}-\d{2}T/,
  );
});
