import { test, expect, jest } from "@jest/globals";
import readConductorOptions from "../../src/conductor/options.mjs";

test("combines CLI flags with conductor configuration", () => {
  const parseArgs = jest.fn(() => ({
    cliArgs: ["--dry-run"],
    dryRun: true,
    force: false,
    helpRequested: false,
    noRebuild: true,
    skipPublication: false,
  }));
  const createConfig = jest.fn(() => ({ lockDir: "/lock" }));
  expect(
    readConductorOptions({ argv: ["node", "conductor"], parseArgs, createConfig }),
  ).toMatchObject({
    dryRun: true,
    force: false,
    helpRequested: false,
    config: { lockDir: "/lock" },
  });
  expect(createConfig).toHaveBeenCalledWith({
    cliArgs: ["--dry-run"],
    cliNoRebuild: true,
    cliSkipPublication: false,
  });
});

test("returns help state without altering it", () => {
  const result = readConductorOptions({
    argv: [],
    parseArgs: () => ({
      cliArgs: [],
      dryRun: false,
      force: true,
      helpRequested: true,
      noRebuild: false,
      skipPublication: true,
    }),
    createConfig: () => ({}),
  });
  expect(result).toMatchObject({ force: true, helpRequested: true });
});

test("uses the default CLI and configuration readers", () => {
  expect(readConductorOptions({ argv: ["node", "conductor"] })).toMatchObject({
    helpRequested: true,
    config: { lockDir: expect.any(String) },
  });
});
