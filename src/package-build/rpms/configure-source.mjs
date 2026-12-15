import path from "node:path";
import prepareAutotools from "./configure/autotools.mjs";
import correctSymbols from "./configure/symbols.mjs";
import assertConfiguredPackageIdentity from "./package/identity.mjs";

export default async function configureRpmSource({
  commandExists,
  config,
  copyFile,
  env,
  exists,
  mkdir,
  packageVersionOverride,
  readFile,
  rm,
  run,
  runInteractive,
  sourceDir,
  writeFile,
}) {
  const configureOptions = (config.CONFIGURE_OPTIONS || "").split(/\s+/).filter(Boolean);
  const ccacheDir = env("CCACHE_DIR", path.posix.join(path.posix.dirname(sourceDir), "ccache"));
  const buildEnv = {
    ...process.env,
    CCACHE_DIR: ccacheDir,
    CCACHE_BASEDIR: sourceDir,
    CCACHE_COMPILERCHECK: "content",
    CCACHE_NOHASHDIR: "1",
    PATH: `/usr/lib64/ccache:${process.env.PATH || ""}`,
  };
  await mkdir(ccacheDir, { recursive: true });
  const configureStamp = path.posix.join(path.posix.dirname(sourceDir), "configure-inputs.json");
  const validateIdentity = () =>
    assertConfiguredPackageIdentity({ packageVersionOverride, readFile, sourceDir });
  const configureInputs = JSON.stringify({
    sourceRevision: (
      await run("git", ["-C", sourceDir, "rev-parse", "HEAD"], { capture: true })
    ).stdout.trim(),
    configureOptions,
    packageVersion: env("PACKAGE_VERSION_OVERRIDE", ""),
    applyPatches: env("APPLY_PATCHES", "1"),
  });
  let cachedConfiguration = "";
  try {
    cachedConfiguration = await readFile(configureStamp, "utf8");
  } catch {}
  if (
    cachedConfiguration === `${configureInputs}\n` &&
    (await exists(path.posix.join(sourceDir, "Makefile")))
  ) {
    console.log(`Reusing configured workspace: ${sourceDir}`);
  } else {
    await prepareAutotools({
      buildEnv,
      commandExists,
      copyFile,
      exists,
      rm,
      runInteractive,
      sourceDir,
    });
    await correctSymbols({ readFile, sourceDir, writeFile });
    await runInteractive("./configure", configureOptions, { cwd: sourceDir, env: buildEnv });
    await validateIdentity();
    await writeFile(configureStamp, `${configureInputs}\n`);
  }
  await validateIdentity();
  return { buildEnv, configureOptions };
}
