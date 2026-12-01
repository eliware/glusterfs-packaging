import path from "node:path";
import pythonPatchAction from "../python-patch.mjs";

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
  const sourceText = (await has(pythonMacroFile)) ? await read(pythonMacroFile, "utf8") : null;
  const action = pythonPatchAction(sourceText);
  if (action === "apply") {
    await execute("git", ["-C", sourceDir, "apply", "--check", patchFile]);
    await executeInteractive("git", ["-C", sourceDir, "apply", patchFile]);
  } else if (action === "error") {
    throw new Error(`patch target has unexpected contents: ${pythonMacroFile}`);
  }
}
