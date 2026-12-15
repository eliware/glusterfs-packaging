import path from "node:path";

export default async function prepareAutotools({
  buildEnv,
  commandExists,
  copyFile,
  exists,
  rm,
  runInteractive,
  sourceDir,
}) {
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
}
