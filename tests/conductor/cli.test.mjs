import { test, expect } from "@jest/globals";
import parseConductorCliArgs, { CONDUCTOR_HELP } from "../../src/conductor/cli.mjs";
test("requires an explicit mode when arguments are supplied", () => {
  expect(() => parseConductorCliArgs(["node", "conductor.mjs", "--force"])).toThrow(
    "choose exactly one conductor mode",
  );
});
test("parses dry-run flags and valued options", () => {
  const result = parseConductorCliArgs([
    "node",
    "conductor.mjs",
    "--dry-run",
    "--repo-path",
    "/repo",
    "--no-rebuild",
  ]);
  expect(result.dryRun).toBe(true);
  expect(result.helpRequested).toBe(false);
  expect(result.noRebuild).toBe(true);
  expect(result.cliArgs.get("repo-path")).toBe("/repo");
});
test("accepts legacy candidate and repository aliases", () => {
  const result = parseConductorCliArgs([
    "node",
    "conductor.mjs",
    "--dry-run",
    "--candidate",
    "/workspace",
    "--repo",
    "/publication",
  ]);
  expect(result.cliArgs.get("candidate")).toBe("/workspace");
  expect(result.cliArgs.get("repo")).toBe("/publication");
});
test("parses wet-run mode and exposes stable help text", () => {
  const result = parseConductorCliArgs(["node", "conductor.mjs", "--wet-run"]);
  expect(result.dryRun).toBe(false);
  expect(result.helpRequested).toBe(false);
  expect(CONDUCTOR_HELP).toContain("--wet-run");
});
test("requests help without arguments", () => {
  expect(parseConductorCliArgs(["node", "conductor.mjs"]).helpRequested).toBe(true);
});
test("rejects unknown options explicitly", () => {
  expect(() => parseConductorCliArgs(["node", "conductor.mjs", "--wet-rnu"])).toThrow(
    "unknown conductor option: --wet-rnu",
  );
});
test("rejects positional arguments and missing option values", () => {
  expect(() => parseConductorCliArgs(["node", "conductor.mjs", "dry-run"])).toThrow(
    "unexpected conductor argument: dry-run",
  );
  expect(() =>
    parseConductorCliArgs(["node", "conductor.mjs", "--wet-run", "--repo-path"]),
  ).toThrow("missing value for --repo-path");
});
test("accepts explicit help with other arguments", () => {
  expect(parseConductorCliArgs(["node", "conductor.mjs", "--help"]).helpRequested).toBe(true);
});
