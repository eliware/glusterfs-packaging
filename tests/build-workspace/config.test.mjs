import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import loadWorkspaceConfig from "../../src/build-workspace/config.mjs";

test("loads and merges the workspace build configuration", async () => {
  const parse = jest.fn(async () => ({ GLUSTER_VERSION: "27.0.0", CHANNEL: "stable" }));
  await expect(
    loadWorkspaceConfig({
      root: "/repo",
      environment: { CHANNEL: "preview" },
      readEnv: (_name, fallback) => fallback,
      has: async () => true,
      parse,
    }),
  ).resolves.toEqual({
    configFile: path.join("/repo", "config/el10-x86_64.env"),
    config: { GLUSTER_VERSION: "27.0.0", CHANNEL: "preview" },
  });
  expect(parse).toHaveBeenCalledWith(path.join("/repo", "config/el10-x86_64.env"));
});

test("rejects a missing workspace build configuration", async () => {
  await expect(
    loadWorkspaceConfig({
      root: "/repo",
      environment: {},
      readEnv: (_name, fallback) => fallback,
      has: async () => false,
      parse: jest.fn(),
    }),
  ).rejects.toThrow("build config does not exist");
});
