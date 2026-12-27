import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import resolveDebBuildConfig from "../../../src/package-build/debs/config.mjs";

const baseConfig = {
  TARGET_OS: "debian",
  DEB_SUITE: "bookworm",
  TARGET_ARCH: "amd64",
  GLUSTER_VERSION: "",
  GLUSTER_TAG: "",
};
const dependencies = (overrides = {}) => {
  const readEnv = jest.fn((_name, fallback) => fallback);
  const readConfig = jest.fn(async () => baseConfig);
  const execute = jest.fn(async () => ({ stdout: "8\n" }));
  return { root: "/repo", environment: {}, readEnv, readConfig, execute, ...overrides };
};

test("resolves default Debian paths, source ref, and jobs", async () => {
  const input = dependencies();
  await expect(resolveDebBuildConfig(input)).resolves.toMatchObject({
    target: "debian",
    suite: "bookworm",
    workspace: "/workspaces/debian-bookworm",
    sourceDir: "/workspaces/debian-bookworm/source",
    outputDir: path.join("/repo", "artifacts/debian/bookworm/amd64/11.2"),
    sourceRef: "v11.2",
    jobs: "8",
  });
});

test("applies process overrides and explicit build paths", async () => {
  const input = dependencies({
    environment: {
      TARGET_OS: "ubuntu",
      DEB_SUITE: "noble",
      TARGET_ARCH: "arm64",
      GLUSTER_VERSION: "15.2.0",
      GLUSTER_TAG: "v15.2.0",
    },
  });
  input.readEnv.mockImplementation(
    (name, fallback) =>
      ({
        BUILD_CONFIG: "/custom/build.env",
        WORKSPACE_ROOT: "/custom/workspace",
        SOURCE_DIR: "/custom/source",
        OUTPUT_DIR: "/custom/output",
        SOURCE_REF: "vrolling",
        JOBS: "12",
      })[name] ?? fallback,
  );
  await expect(resolveDebBuildConfig(input)).resolves.toMatchObject({
    target: "ubuntu",
    suite: "noble",
    workspace: "/custom/workspace",
    sourceDir: "/custom/source",
    outputDir: "/custom/output",
    sourceRef: "vrolling",
    jobs: "12",
  });
  expect(input.readConfig).toHaveBeenCalledWith("/custom/build.env");
});

test("requires a target operating system and suite", async () => {
  for (const config of [
    { TARGET_OS: "", DEB_SUITE: "bookworm" },
    { TARGET_OS: "debian", DEB_SUITE: "" },
  ]) {
    const input = dependencies({ readConfig: async () => config });
    await expect(resolveDebBuildConfig(input)).rejects.toThrow(
      "TARGET_OS and DEB_SUITE are required",
    );
  }
});
