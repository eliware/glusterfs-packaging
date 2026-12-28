import { expect, jest, test } from "@jest/globals";
import loadDebBuildConfig from "../../../src/package-build/debs/config-file.mjs";

test("loads the configured Debian file and merges process values", async () => {
  const readEnv = jest.fn((_name, fallback) => fallback);
  const readConfig = jest.fn(async () => ({
    TARGET_OS: "debian",
    DEB_SUITE: "bookworm",
    KEEP: "file",
  }));
  await expect(
    loadDebBuildConfig({ root: "/repo", environment: { KEEP: "process" }, readEnv, readConfig }),
  ).resolves.toEqual({ TARGET_OS: "debian", DEB_SUITE: "bookworm", KEEP: "process" });
  expect(readConfig).toHaveBeenCalledWith("/repo/config/debian-bookworm-amd64.env");
  readEnv.mockImplementation((name, fallback) =>
    name === "BUILD_CONFIG" ? "/custom/build.env" : fallback,
  );
  await loadDebBuildConfig({ root: "/repo", environment: {}, readEnv, readConfig });
  expect(readConfig).toHaveBeenLastCalledWith("/custom/build.env");
});
