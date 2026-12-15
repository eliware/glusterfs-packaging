import pythonPatchAction from "../python-patch.mjs";

export default async function applyPatch({
  sourceDir,
  patchFile,
  pythonMacroFile,
  has,
  read,
  execute,
  executeInteractive,
  actionFor = pythonPatchAction,
}) {
  const sourceText = (await has(pythonMacroFile)) ? await read(pythonMacroFile, "utf8") : null;
  const action = actionFor(sourceText);
  if (action === "apply") {
    await execute("git", ["-C", sourceDir, "apply", "--check", patchFile]);
    await executeInteractive("git", ["-C", sourceDir, "apply", patchFile]);
  } else if (action === "error") {
    throw new Error(`patch target has unexpected contents: ${pythonMacroFile}`);
  }
}
