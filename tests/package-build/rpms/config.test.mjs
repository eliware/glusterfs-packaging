import { expect, jest, test } from "@jest/globals";
import loadRpmBuildConfig from "../../../src/package-build/rpms/config.mjs";

test("loads RPM config and resolves build paths", async () => {
  const exists = jest.fn(async () => true);
  const parseEnvFile = jest.fn(async () => ({ GLUSTER_TAG: "v27.0.0", SETTING: "file" }));
  const readEnv = jest.fn((_name, fallback) => fallback);
  await expect(
    loadRpmBuildConfig({
      root: "/repo",
      environment: { SETTING: "process" },
      readEnv,
      exists,
      parseEnvFile,
    }),
  ).resolves.toEqual({
    config: { GLUSTER_TAG: "v27.0.0", SETTING: "process" },
    sourceDir: "/repo/source",
    outputDir: "/repo/artifacts/el10/x86_64/stable",
    selinuxDir: "/repo/selinux-source",
    sourceRef: "v27.0.0",
    sourceCommit: "",
  });
  expect(parseEnvFile).toHaveBeenCalledWith("/repo/config/el10-x86_64.env");
});

test("rejects a missing RPM config file", async () => {
  await expect(
    loadRpmBuildConfig({
      root: "/repo",
      environment: {},
      readEnv: (_name, fallback) => fallback,
      exists: async () => false,
      parseEnvFile: jest.fn(),
    }),
  ).rejects.toThrow("build config does not exist");
});
