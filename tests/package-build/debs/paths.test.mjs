import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import resolveDebPaths from "../../../src/package-build/debs/paths.mjs";

test("resolves default package paths and validates target and suite", () => {
  const readEnv = jest.fn((_name, fallback) => fallback);
  expect(
    resolveDebPaths({
      root: "/repo",
      config: { TARGET_OS: "debian", DEB_SUITE: "bookworm", TARGET_ARCH: "amd64" },
      readEnv,
    }),
  ).toEqual({
    target: "debian",
    suite: "bookworm",
    workspace: "/workspaces/debian-bookworm",
    sourceDir: "/workspaces/debian-bookworm/source",
    outputDir: path.join("/repo", "artifacts/debian/bookworm/amd64/11.2"),
  });
  expect(() =>
    resolveDebPaths({ root: "/repo", config: { TARGET_OS: "", DEB_SUITE: "bookworm" }, readEnv }),
  ).toThrow("TARGET_OS and DEB_SUITE are required");
  readEnv.mockImplementation(
    (name, fallback) =>
      ({
        WORKSPACE_ROOT: "/custom/work",
        SOURCE_DIR: "/custom/source",
        OUTPUT_DIR: "/custom/output",
      })[name] ?? fallback,
  );
  expect(
    resolveDebPaths({
      root: "/repo",
      config: { TARGET_OS: "ubuntu", DEB_SUITE: "noble", TARGET_ARCH: "arm64" },
      readEnv,
    }),
  ).toMatchObject({
    workspace: "/custom/work",
    sourceDir: "/custom/source",
    outputDir: "/custom/output",
  });
});
