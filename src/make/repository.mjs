import path from "node:path";
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import { repoRoot } from "../lib/values.mjs";
import { default as exists } from "../lib/exists.mjs";
import { default as remove } from "../lib/remove.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";

export default async function makeRepository(
  versionDir = process.argv[2] || path.join(repoRoot, "artifacts/el10/x86_64/stable"),
  stableDir = process.argv[3] || path.join(repoRoot, "artifacts/el10/x86_64/stable"),
  dependencies = {},
) {
  const {
    copy = copyFile,
    createDirectory = mkdir,
    list = readdir,
    write = writeFile,
    has = exists,
    removePath = remove,
    execute = run,
    executeInteractive = runInteractive,
    log = console.log,
  } = dependencies;
  if (!(await has(versionDir))) throw new Error(`package directory does not exist: ${versionDir}`);
  await executeInteractive("createrepo_c", ["--update", versionDir]);
  await removePath(stableDir);
  await createDirectory(stableDir, { recursive: true });
  for (const file of await list(versionDir))
    await copy(path.join(versionDir, file), path.join(stableDir, file)).catch(() => {});
  await executeInteractive("createrepo_c", ["--update", stableDir]);
  for (const directory of [versionDir, stableDir]) {
    const rpmFiles = (await list(directory)).filter((file) => file.endsWith(".rpm")).sort();
    if (!rpmFiles.length) throw new Error(`no RPM files found in ${directory}`);
    const { stdout } = await execute("sha256sum", ["--", ...rpmFiles], {
      cwd: directory,
      capture: true,
    });
    await write(path.join(directory, "SHA256SUMS"), stdout);
  }
  log(`Repository metadata generated for ${versionDir}`);
}
