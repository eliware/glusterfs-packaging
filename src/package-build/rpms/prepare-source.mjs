import path from "node:path";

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
  sourceRef,
  writeFile,
}) {
  if (sourceMainDir) {
    if (!(await exists(path.posix.join(sourceMainDir, ".git"))))
      await runInteractive("git", ["clone", config.UPSTREAM_REPOSITORY, sourceMainDir]);
    await runInteractive("git", ["-C", sourceMainDir, "fetch", "--prune", "origin", sourceRef]);
    if (!(await exists(path.posix.join(sourceDir, ".git")))) {
      await runInteractive("git", [
        "-C",
        sourceMainDir,
        "worktree",
        "add",
        "--detach",
        sourceDir,
        "FETCH_HEAD",
      ]);
    } else {
      const current = (
        await run("git", ["-C", sourceDir, "rev-parse", "HEAD"], { capture: true })
      ).stdout.trim();
      const target = (
        await run("git", ["-C", sourceMainDir, "rev-parse", "FETCH_HEAD"], { capture: true })
      ).stdout.trim();
      if (current !== target) {
        await runInteractive("git", ["-C", sourceDir, "reset", "--hard", "FETCH_HEAD"]);
        await runInteractive("git", ["-C", sourceDir, "clean", "-fdx"]);
      }
    }
  } else if (!(await exists(path.posix.join(sourceDir, ".git")))) {
    await runInteractive("git", [
      "clone",
      "--branch",
      sourceRef,
      "--depth",
      "1",
      config.UPSTREAM_REPOSITORY,
      sourceDir,
    ]);
  } else if (sourceRef) {
    await runInteractive("git", ["-C", sourceDir, "fetch", "--depth", "1", "origin", sourceRef]);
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
  if (packageVersionOverride) {
    const stable = /^(\d+\.\d+(?:\.\d+)?)$/.exec(packageVersionOverride);
    const rolling = /^(\d{4}\.\d{2}\.\d{2})-0\.git([0-9a-f]+)$/i.exec(packageVersionOverride);
    const value = stable
      ? `v${stable[1]}-0\n`
      : rolling
        ? `v${rolling[1]}-0-g${rolling[2]}\n`
        : null;
    if (!value)
      throw new Error(`unsupported RPM package version override: ${packageVersionOverride}`);
    await writeFile(path.posix.join(sourceDir, "VERSION"), value);
  } else {
    await rm(path.posix.join(sourceDir, "VERSION"), { force: true });
  }
}
