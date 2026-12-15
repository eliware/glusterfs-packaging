import path from "node:path";
import writeRpmPackageVersion from "./package/version.mjs";

export default async function prepareRpmSource({
  config,
  applyPatches,
  exists,
  packageVersionOverride,
  patchFile,
  pythonMacroFile,
  pythonPatchAction,
  readFile,
  rm,
  run,
  runInteractive,
  sourceDir,
  sourceMainDir,
  sourcePrepared = false,
  sourceRef,
  sourceCommit,
  writeFile,
}) {
  if (sourceMainDir) {
    if (!(await exists(path.posix.join(sourceMainDir, ".git"))))
      await runInteractive("git", ["clone", config.UPSTREAM_REPOSITORY, sourceMainDir]);
    if (!sourcePrepared)
      await runInteractive("git", [
        "-C",
        sourceMainDir,
        "fetch",
        "--prune",
        "origin",
        sourceCommit || sourceRef,
      ]);
    const targetRef = sourcePrepared ? "HEAD" : "FETCH_HEAD";
    if (!(await exists(path.posix.join(sourceDir, ".git")))) {
      await runInteractive("git", [
        "-C",
        sourceMainDir,
        "worktree",
        "add",
        "--detach",
        sourceDir,
        targetRef,
      ]);
    } else {
      const current = (
        await run("git", ["-C", sourceDir, "rev-parse", "HEAD"], { capture: true })
      ).stdout.trim();
      const target = (
        await run("git", ["-C", sourceMainDir, "rev-parse", targetRef], { capture: true })
      ).stdout.trim();
      if (current !== target) {
        await runInteractive("git", ["-C", sourceDir, "reset", "--hard", targetRef]);
        await runInteractive("git", ["-C", sourceDir, "clean", "-fdx"]);
      }
    }
  } else if (!(await exists(path.posix.join(sourceDir, ".git")))) {
    if (sourceCommit)
      await runInteractive("git", [
        "clone",
        "--filter=blob:none",
        "--no-tags",
        "--no-checkout",
        config.UPSTREAM_REPOSITORY,
        sourceDir,
      ]);
    else
      await runInteractive("git", [
        "clone",
        "--branch",
        sourceRef,
        "--depth",
        "1",
        config.UPSTREAM_REPOSITORY,
        sourceDir,
      ]);
    if (sourceCommit) {
      await runInteractive("git", [
        "-C",
        sourceDir,
        "fetch",
        "--depth",
        "1",
        "origin",
        sourceCommit,
      ]);
      await runInteractive("git", ["-C", sourceDir, "checkout", "--detach", "FETCH_HEAD"]);
    }
  } else if (sourceCommit || sourceRef) {
    await runInteractive("git", [
      "-C",
      sourceDir,
      "fetch",
      "--depth",
      "1",
      "origin",
      sourceCommit || sourceRef,
    ]);
    await runInteractive("git", ["-C", sourceDir, "reset", "--hard", "FETCH_HEAD"]);
  }
  if (applyPatches && (await exists(patchFile))) {
    try {
      const text = (await exists(pythonMacroFile)) ? await readFile(pythonMacroFile, "utf8") : null;
      const action = pythonPatchAction(text);
      if (action === "apply") {
        await run("git", ["-C", sourceDir, "apply", "--check", patchFile]);
        await runInteractive("git", ["-C", sourceDir, "apply", patchFile]);
      } else if (action === "error")
        throw new Error(`patch target has unexpected contents: ${pythonMacroFile}`);
    } catch (error) {
      if (error.message.startsWith("patch target has unexpected contents:")) throw error;
      throw new Error(`patch does not apply cleanly: ${patchFile}`, { cause: error });
    }
  }
  await writeRpmPackageVersion({ packageVersionOverride, rm, sourceDir, writeFile });
}
