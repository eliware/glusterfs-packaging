import run from "./run.mjs";
export default async function commandExists(command) {
  try {
    await run("which", [command], { capture: true });
    return true;
  } catch {
    return false;
  }
}
