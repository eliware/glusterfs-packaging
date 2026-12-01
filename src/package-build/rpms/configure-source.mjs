import path from "node:path";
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
    const generated =
      (await exists(path.posix.join(sourceDir, "configure"))) &&
      (await exists(path.posix.join(sourceDir, "Makefile.in")));
    if (generated) console.log("Using upstream generated configure. Do not run autogen.sh.");
    else {
      for (const tool of ["autoconf", "automake", "libtoolize"])
        if (!(await commandExists(tool))) throw new Error(`missing Autotools component: ${tool}`);
      const original = path.posix.join(sourceDir, "configure");
      const preserved = path.posix.join(sourceDir, ".configure.upstream");
      const preserveOriginal = await exists(original);
      if (preserveOriginal) await copyFile(original, preserved);
      try {
        await runInteractive("./autogen.sh", [], { cwd: sourceDir, env: buildEnv });
      } finally {
        if (preserveOriginal) {
          await copyFile(preserved, original);
          await rm(preserved, { force: true });
        }
      }
    }
    const configureFile = path.posix.join(sourceDir, "configure");
    const lines = (await readFile(configureFile, "utf8")).split("\n");
    const symbolLine = lines.findIndex(
      (line) => line === 'lt_cv_sys_global_symbol_to_cdecl="$SED -n"\\',
    );
    if (symbolLine >= 0 && lines[symbolLine + 1]?.startsWith("$lt_cdecl_hook")) {
      lines.splice(
        symbolLine,
        5,
        "lt_cv_sys_global_symbol_to_cdecl=\"$SED -n -e 's/^T .* \\(.*\\)$/extern int \\1();/p' -e 's/^$symcode$symcode* .* \\(.*\\)$/extern char \\1;/p'\"",
      );
      await writeFile(configureFile, lines.join("\n"));
    }
    await runInteractive("./configure", configureOptions, { cwd: sourceDir, env: buildEnv });
    await validateIdentity();
    await writeFile(configureStamp, `${configureInputs}\n`);
  }
  await validateIdentity();
  return { buildEnv, configureOptions };
}
