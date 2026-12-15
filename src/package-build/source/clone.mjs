export default async function cloneSource({
  repository,
  sourceDir,
  sourceRef,
  sourceCommit,
  executeInteractive,
}) {
  if (sourceCommit)
    await executeInteractive("git", [
      "clone",
      "--filter=blob:none",
      "--no-tags",
      "--no-checkout",
      repository,
      sourceDir,
    ]);
  else
    await executeInteractive("git", [
      "clone",
      "--branch",
      sourceRef,
      "--depth",
      "1",
      repository,
      sourceDir,
    ]);
  if (sourceCommit) {
    await executeInteractive("git", [
      "-C",
      sourceDir,
      "fetch",
      "--depth",
      "1",
      "origin",
      sourceCommit,
    ]);
    await executeInteractive("git", ["-C", sourceDir, "checkout", "--detach", "FETCH_HEAD"]);
  }
}
