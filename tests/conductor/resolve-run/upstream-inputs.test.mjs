import { test, expect, jest } from "@jest/globals";
import upstreamInputs from "../../../src/conductor/resolve-run/upstream-inputs.mjs";
const releases = [{ tag_name: "v11.2" }];
const commit = "a".repeat(40);
const setup = (overrides) => ({
  env: () => "epel10-stable",
  retryUpstream: (_, task) => task(),
  log: jest.fn(),
  checkGitHubRateLimit: async () => ({ checked: false }),
  ...overrides,
});
test("uses non-peeled tags and quota details", async () => {
  const run = async (_command, args) => {
    if (args[0] === "--fail") return { stdout: JSON.stringify(releases) };
    if (args.some((value) => String(value).includes("^{}"))) return { stdout: "\n" };
    return { stdout: `${commit}\n` };
  };
  const input = setup({
    run,
    checkGitHubRateLimit: async () => ({
      checked: true,
      remaining: 2,
      limit: 5,
      reset: 1767225600,
    }),
  });
  const output = await upstreamInputs(input);
  expect(output.sourceCommit).toBe(commit);
  expect(input.log).toHaveBeenCalledTimes(2);
});

test("rejects missing releases and empty lane selections", async () => {
  await expect(upstreamInputs(setup({ run: async () => ({ stdout: "[]" }) }))).rejects.toThrow(
    "no stable GlusterFS release",
  );
  await expect(
    upstreamInputs(
      setup({ env: (name, fallback) => (name === "CONDUCTOR_LANES" ? "missing" : fallback) }),
    ),
  ).rejects.toThrow("no conductor lanes selected");
});

test("reports an unavailable source during container preflight", async () => {
  const input = setup({
    env: (name, fallback) => (name === "CONDUCTOR_SERVICE_CHILD" ? "1" : fallback),
    dryRun: true,
    run: async () => ({ stdout: commit }),
    checkGitHubRateLimit: async () => {
      throw new Error("offline");
    },
  });
  const result = await upstreamInputs(input);
  expect(result.rollingCommit).toBe(commit);
  expect(input.log).toHaveBeenCalledWith("source unavailable during preflight", "epel10-stable");
});
