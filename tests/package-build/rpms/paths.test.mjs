import { expect, jest, test } from "@jest/globals";
import resolveRpmBuildPaths from "../../../src/package-build/rpms/paths.mjs";

test("resolves RPM source and output paths with environment overrides", () => {
  const readEnv = jest.fn(
    (name, fallback) => ({ SOURCE_DIR: "/src", SOURCE_COMMIT: "abc" })[name] ?? fallback,
  );
  expect(resolveRpmBuildPaths({ root: "/repo", config: { GLUSTER_TAG: "v27" }, readEnv })).toEqual({
    sourceDir: "/src",
    outputDir: "/repo/artifacts/el10/x86_64/stable",
    selinuxDir: "/repo/selinux-source",
    sourceRef: "v27",
    sourceCommit: "abc",
  });
});
