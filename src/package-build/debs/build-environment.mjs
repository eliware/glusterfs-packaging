export default function createDebBuildEnvironment({ environment, sourceDir, jobs }) {
  return {
    args: ["-us", "-uc", "-b", `-j${jobs}`],
    options: {
      cwd: sourceDir,
      env: {
        ...environment,
        CCACHE_BASEDIR: sourceDir,
        CCACHE_COMPILERCHECK: "content",
        CCACHE_NOHASHDIR: "1",
        DEB_BUILD_OPTIONS: `parallel=${jobs}`,
        PATH: `/usr/lib/ccache:${environment.PATH || ""}`,
      },
    },
  };
}
