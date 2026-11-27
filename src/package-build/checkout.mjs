import crypto from "node:crypto";
import path from "node:path";
import pythonPatchAction from "../python-patch.mjs";

export default async function prepareDebSource(options) {
  const {
    root,
    workspace,
    sourceDir,
    outputDir,
    sourceRef,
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
    await executeInteractive("git", [
      "clone",
      "--branch",
      sourceRef,
      "--depth",
      "1",
      config.UPSTREAM_REPOSITORY || "https://github.com/gluster/glusterfs.git",
      sourceDir,
    ]);
  } else if (readEnv("SOURCE_REF")) {
    await executeInteractive("git", [
      "-C",
      sourceDir,
      "fetch",
      "--depth",
      "1",
      "origin",
      sourceRef,
    ]);
    await executeInteractive("git", ["-C", sourceDir, "reset", "--hard", "FETCH_HEAD"]);
    await executeInteractive("git", ["-C", sourceDir, "clean", "-fdx"]);
  }
  const patchFile = path.join(root, "patches/python312-version-detection.patch");
  const pythonMacroFile = path.join(sourceDir, "contrib/aclocal/python.m4");
  if (readEnv("APPLY_PATCHES", "1") === "1" && (await has(patchFile))) {
    const sourceText = (await has(pythonMacroFile)) ? await read(pythonMacroFile, "utf8") : null;
    const action = pythonPatchAction(sourceText);
    if (action === "apply") {
      await execute("git", ["-C", sourceDir, "apply", "--check", patchFile]);
      await executeInteractive("git", ["-C", sourceDir, "apply", patchFile]);
    } else if (action === "error") {
      throw new Error(`patch target has unexpected contents: ${pythonMacroFile}`);
    }
  }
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
