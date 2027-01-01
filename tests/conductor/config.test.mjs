import { afterEach, test, expect } from "@jest/globals";
import path from "node:path";
import createConductorConfig from "../../src/conductor/config.mjs";

const environmentNames = [
  "CONDUCTOR_WORKSPACE_ROOT",
  "PUBLISH_ROOT",
  "CONDUCTOR_STATE_ROOT",
  "CONDUCTOR_REPOSITORY_COMMIT_SCRIPT",
  "CONDUCTOR_NO_REBUILD",
  "CONDUCTOR_NO_PUBLISH",
  "CONDUCTOR_STATE_FILE",
  "CONDUCTOR_LOG_ROOT",
  "CONDUCTOR_SCRATCH_ROOT",
  "CONDUCTOR_SMOKE_RESULT_ROOT",
  "GLUSTER_LIVE_REPOSITORY_ROOT",
];
const originalEnvironment = Object.fromEntries(
  environmentNames.map((name) => [name, process.env[name]]),
);

afterEach(() => {
  for (const name of environmentNames) {
    const value = originalEnvironment[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

test("uses default paths and disables optional publication steps", () => {
  for (const name of environmentNames) delete process.env[name];
  const config = createConductorConfig({
    cliArgs: new Map(),
    cliNoRebuild: false,
    cliSkipPublication: false,
  });
  expect(config).toMatchObject({
    repositoryCommitScript: "",
    noRebuild: false,
    skipPublication: false,
  });
  expect(config.lockDir).toMatch(/[\\/]lock$/);
  expect(config.stateFile).toBe(path.join(config.stateRoot, "rpm-conductor-state.json"));
  expect(config.workspaceRoot).toBe("/var/lib/gluster-packaging/workspaces");
  expect(config.smokeResultRoot).toBe("/var/lib/gluster-packaging/smoke-results");
});

test("applies CLI paths, environment values, and boolean overrides", () => {
  const cliArgs = new Map([
    ["candidate", "/candidate"],
    ["repo", "/repository"],
  ]);
  process.env.CONDUCTOR_STATE_ROOT = "/state";
  process.env.CONDUCTOR_REPOSITORY_COMMIT_SCRIPT = "/repo/commit.mjs";
  process.env.CONDUCTOR_NO_REBUILD = "1";
  process.env.CONDUCTOR_NO_PUBLISH = "1";
  process.env.CONDUCTOR_STATE_FILE = "/state/custom.json";

  const config = createConductorConfig({ cliArgs, cliNoRebuild: false, cliSkipPublication: false });

  expect(config.repositoryCommitScript).toBe("/repo/commit.mjs");
  expect(config.lockDir).toBe(path.join("/state", "lock"));
  expect(config.workspaceRoot).toBe("/candidate");
  expect(config.stateFile).toBe("/state/custom.json");
  expect(config.noRebuild).toBe(true);
  expect(config.skipPublication).toBe(true);
  expect(process.env.PUBLISH_ROOT).toBe("/repository");
});

test("honors explicit CLI flags and candidate path aliases", () => {
  const config = createConductorConfig({
    cliArgs: new Map([
      ["candidate-path", "/candidate-path"],
      ["repo-path", "/repo-path"],
    ]),
    cliNoRebuild: true,
    cliSkipPublication: true,
  });
  expect(config.workspaceRoot).toBe("/candidate-path");
  expect(config.noRebuild).toBe(true);
  expect(config.skipPublication).toBe(true);
  expect(process.env.PUBLISH_ROOT).toBe("/repo-path");
});
