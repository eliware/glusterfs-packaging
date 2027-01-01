import { expect, jest, test } from "@jest/globals";
import resolveUpstreamInputs from "../../../src/conductor/resolve-run/upstream.mjs";

const releases = [
  { tag_name: "v11.1", draft: false, prerelease: false, published_at: "2025-12-01" },
  { tag_name: "v11.2", draft: false, prerelease: false, published_at: "2026-01-01" },
  { tag_name: "v12.0-rc1", draft: false, prerelease: true, published_at: "2026-02-01" },
];
const commit = "a".repeat(40);

const setup = (overrides = {}) => {
  const run = jest.fn(async (_command, args) =>
    args[0] === "--fail" ? { stdout: JSON.stringify(releases) } : { stdout: `${commit}\n` },
  );
  const retryUpstream = jest.fn(async (_label, operation) => operation());
  const checkGitHubRateLimit = jest.fn(async () => ({ checked: false }));
  const log = jest.fn();
  return { run, retryUpstream, checkGitHubRateLimit, log, ...overrides };
};

test("selects the latest stable release and resolves source commits", async () => {
  await expect(resolveUpstreamInputs(setup())).resolves.toEqual({
    stableTag: "v11.2",
    sourceCommit: commit,
    rollingCommit: commit,
    failures: new Map(),
  });
});

test("selects the highest stable version even when an older release has a newer date", async () => {
  const input = setup({
    run: async (_command, args) =>
      args[0] === "--fail"
        ? {
            stdout: JSON.stringify([
              { tag_name: "v9.0", published_at: "2026-12-01" },
              { tag_name: "v10.0", published_at: "2026-01-01" },
            ]),
          }
        : { stdout: commit },
  });
  await expect(resolveUpstreamInputs(input)).resolves.toMatchObject({ stableTag: "v10.0" });
});

test("uses the unpeeled tag and logs quota information when needed", async () => {
  const input = setup({
    run: async (_command, args) => {
      if (args[0] === "--fail") return { stdout: JSON.stringify(releases) };
      return { stdout: args.some((value) => String(value).includes("^{}")) ? "\n" : `${commit}\n` };
    },
    checkGitHubRateLimit: async () => ({
      checked: true,
      remaining: 2,
      limit: 5,
      reset: 1767225600,
    }),
  });
  const result = await resolveUpstreamInputs(input);
  expect(result.sourceCommit).toBe(commit);
  expect(input.log).toHaveBeenCalledWith(
    "GitHub API quota",
    expect.stringContaining("2/5 remaining"),
  );
});

test.each(["refs/tags", "refs/heads/devel"])("rejects unresolved %s", async (missing) => {
  const input = setup({
    run: async (_command, args) => {
      if (args[0] === "--fail") return { stdout: JSON.stringify(releases) };
      return { stdout: args.some((arg) => String(arg).startsWith(missing)) ? "" : commit };
    },
  });
  const result = await resolveUpstreamInputs(input);
  const failed = missing === "refs/tags" ? "epel10-stable" : "epel10-rolling";
  expect(result.failures.get(failed).message).toContain("could not resolve Gluster");
});

test("rejects a response without stable release tags", async () => {
  const input = setup({ selected: ["epel10-stable"], run: async () => ({ stdout: "[]" }) });
  await expect(resolveUpstreamInputs(input)).rejects.toThrow("no stable GlusterFS release found");
});

test("orders two digit minor versions numerically", async () => {
  const input = setup({
    run: async (_command, args) =>
      args[0] === "--fail"
        ? {
            stdout: JSON.stringify([
              { tag_name: "v11.2", draft: false, prerelease: false },
              { tag_name: "v11.10", draft: false, prerelease: false },
            ]),
          }
        : { stdout: `${commit}\n` },
  });
  await expect(resolveUpstreamInputs(input)).resolves.toMatchObject({ stableTag: "v11.10" });
});

test("orders a major release after the prior minor release", async () => {
  const input = setup({
    run: async (_command, args) =>
      args[0] === "--fail"
        ? {
            stdout: JSON.stringify([
              { tag_name: "v11.9", draft: false, prerelease: false },
              { tag_name: "v10.10", draft: false, prerelease: false },
            ]),
          }
        : { stdout: `${commit}\n` },
  });
  await expect(resolveUpstreamInputs(input)).resolves.toMatchObject({ stableTag: "v11.9" });
});

test("orders v12 after v9 by numeric major version", async () => {
  const input = setup({
    run: async (_command, args) =>
      args[0] === "--fail"
        ? {
            stdout: JSON.stringify([
              { tag_name: "v9.0", draft: false, prerelease: false },
              { tag_name: "v12.0", draft: false, prerelease: false },
            ]),
          }
        : { stdout: `${commit}\n` },
  });
  await expect(resolveUpstreamInputs(input)).resolves.toMatchObject({ stableTag: "v12.0" });
});

test("orders v11.10 after v11.9 by numeric minor version", async () => {
  const input = setup({
    run: async (_command, args) =>
      args[0] === "--fail"
        ? {
            stdout: JSON.stringify([
              { tag_name: "v11.9", draft: false, prerelease: false },
              { tag_name: "v11.10", draft: false, prerelease: false },
            ]),
          }
        : { stdout: `${commit}\n` },
  });
  await expect(resolveUpstreamInputs(input)).resolves.toMatchObject({ stableTag: "v11.10" });
});
test("orders patch releases numerically and excludes draft and prerelease tags", async () => {
  const items = ["v12.0.10", "v12.0", "v12.0.2"].map((tag_name) => ({ tag_name }));
  items.push({ tag_name: "v13.0.1", draft: true }, { tag_name: "v14.1", prerelease: true });
  const input = setup({
    run: async (_, args) => ({ stdout: args[0] === "--fail" ? JSON.stringify(items) : commit }),
  });
  await expect(resolveUpstreamInputs(input)).resolves.toMatchObject({ stableTag: "v12.0.10" });
});
