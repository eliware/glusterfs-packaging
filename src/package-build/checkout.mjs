import crypto from "node:crypto";
import path from "node:path";
import applyPythonPatch from "./python-patch.mjs";

export default async function prepareDebSource(options) {
  const {
    root,
    workspace,
    sourceDir,
    outputDir,
    sourceRef,
    sourceCommit,
    config,
    readEnv,
    has,
    execute,
    executeInteractive,
    makeDirectory,
    read,
    openStream,
    remove,
  } = options;
  await makeDirectory(workspace, { recursive: true });
  await makeDirectory(sourceDir, { recursive: true });
  await makeDirectory(outputDir, { recursive: true });
  if (!(await has(path.join(sourceDir, ".git")))) {
    const repository = config.UPSTREAM_REPOSITORY || "https://github.com/gluster/glusterfs.git";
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
  } else if (readEnv("SOURCE_PREPARED", "0") !== "1" && (sourceCommit || readEnv("SOURCE_REF"))) {
    await executeInteractive("git", [
      "-C",
      sourceDir,
      "fetch",
      "--depth",
      "1",
      "origin",
      sourceCommit || sourceRef,
    ]);
    await executeInteractive("git", ["-C", sourceDir, "reset", "--hard", "FETCH_HEAD"]);
    await executeInteractive("git", ["-C", sourceDir, "clean", "-fdx"]);
  }
  await applyPythonPatch({ root, sourceDir, readEnv, has, read, execute, executeInteractive });
  const archive = path.join(workspace, "debian-packaging.tar.xz");
  if (!config.DEB_PACKAGING_URL || !config.DEB_PACKAGING_SHA256)
    throw new Error("DEB_PACKAGING_URL and DEB_PACKAGING_SHA256 are required");
  if (!(await has(archive)))
    await executeInteractive("curl", [
      "--fail",
      "--location",
      "--retry",
      "5",
      "--output",
      archive,
      config.DEB_PACKAGING_URL,
    ]);
  const hash = crypto.createHash("sha256");
  for await (const chunk of openStream(archive)) hash.update(chunk);
  const digest = hash.digest("hex");
  if (digest !== config.DEB_PACKAGING_SHA256)
    throw new Error("DEB packaging archive checksum mismatch: " + digest);
  await remove(path.join(sourceDir, "debian"), { recursive: true, force: true });
  await executeInteractive("tar", ["-xJf", archive, "-C", sourceDir]);
}
