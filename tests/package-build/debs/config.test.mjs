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
  const execute = jest.fn(async () => ({ stdout: "8\n" }));
  return { root: "/repo", config: baseConfig, readEnv, execute, ...overrides };
};

test("resolves default Debian paths, source ref, and jobs", async () => {
  const input = dependencies();
  await expect(resolveDebBuildConfig(input)).resolves.toMatchObject({
    target: "debian",
    suite: "bookworm",
    sourceRef: "v11.2",
    jobs: "8",
  });
});

test("applies process overrides and explicit build paths", async () => {
  const input = dependencies({
    config: {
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
        SOURCE_REF: "vrolling",
        JOBS: "12",
      })[name] ?? fallback,
  );
  await expect(resolveDebBuildConfig(input)).resolves.toMatchObject({
    target: "ubuntu",
    suite: "noble",
    sourceRef: "vrolling",
    jobs: "12",
  });
});

test("requires a target operating system and suite", async () => {
  for (const config of [
    { TARGET_OS: "", DEB_SUITE: "bookworm" },
    { TARGET_OS: "debian", DEB_SUITE: "" },
  ]) {
    const input = dependencies({ config });
    await expect(resolveDebBuildConfig(input)).rejects.toThrow(
      "TARGET_OS and DEB_SUITE are required",
    );
  }
});
