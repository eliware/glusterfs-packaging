import path from "node:path";
import applyPatch from "./patch.mjs";

export default async function applyPythonPatch({
  root,
  sourceDir,
  readEnv,
  has,
  read,
  execute,
  executeInteractive,
}) {
  const patchFile = path.join(root, "patches/python312-version-detection.patch");
  const pythonMacroFile = path.join(sourceDir, "contrib/aclocal/python.m4");
  if (readEnv("APPLY_PATCHES", "1") !== "1" || !(await has(patchFile))) return;
  await applyPatch({
    sourceDir,
    patchFile,
    pythonMacroFile,
    has,
    read,
    execute,
    executeInteractive,
  });
}
