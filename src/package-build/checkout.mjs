import extractDebArchive from "./checkout/archive.mjs";
import cloneSource from "./source/clone.mjs";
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
    await cloneSource({ repository, sourceDir, sourceRef, sourceCommit, executeInteractive });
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
  await extractDebArchive({
    workspace,
    sourceDir,
    config,
    has,
    executeInteractive,
    openStream,
    remove,
  });
}
