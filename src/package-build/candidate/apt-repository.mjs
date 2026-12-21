export default async function createAptRepository({
  runInBuilder,
  commonMounts,
  suite,
  builderImage,
  smokePackageDir,
  buildLog,
}) {
  await runInBuilder(
    [
      ...commonMounts,
      "--env",
      `DEB_SUITE=${suite}`,
      "--env",
      "TARGET_ARCH=amd64",
      builderImage,
      "/packaging/bin/make-apt-repository.mjs",
      smokePackageDir,
      "stable",
      "amd64",
    ],
    { logFile: buildLog },
  );
}
