import { expect, test } from "@jest/globals";
import createDebBuildEnvironment from "../../../src/package-build/debs/build-environment.mjs";

test("builds dpkg options and environment for the selected source and job count", () => {
  expect(
    createDebBuildEnvironment({
      environment: { PATH: "/usr/bin", KEEP: "value" },
      sourceDir: "/work/source",
      jobs: 6,
    }),
  ).toEqual({
    args: ["-us", "-uc", "-b", "-j6"],
    options: {
      cwd: "/work/source",
      env: {
        PATH: "/usr/lib/ccache:/usr/bin",
        KEEP: "value",
        CCACHE_BASEDIR: "/work/source",
        CCACHE_COMPILERCHECK: "content",
        CCACHE_NOHASHDIR: "1",
        DEB_BUILD_OPTIONS: "parallel=6",
      },
    },
  });
});

test("uses an empty PATH suffix when the environment has no PATH", () => {
  expect(
    createDebBuildEnvironment({ environment: {}, sourceDir: "/source", jobs: 1 }).options.env.PATH,
  ).toBe("/usr/lib/ccache:");
});
