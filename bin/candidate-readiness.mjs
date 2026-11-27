import { fileURLToPath } from "node:url";
import writeCandidateManifest from "../src/candidate-readiness/write.mjs";
import waitForCandidate from "../src/candidate-readiness/wait.mjs";
const argument = (name, fallback = "") => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] || fallback : fallback;
};
async function main() {
  const candidateDir = argument("candidate-dir");
  const packageDir = argument("package-dir");
  if (!candidateDir || !packageDir)
    throw new Error("--candidate-dir and --package-dir are required");
  if (process.argv.includes("--write")) {
    const result = await writeCandidateManifest({ candidateDir, packageDir });
    console.log(
      `candidate ready: ${result.manifest.files.length} files ${result.manifest.package_dir}`,
    );
    return;
  }
  if (process.argv.includes("--verify")) {
    const manifest = await waitForCandidate({
      candidateDir,
      packageDir,
      timeoutMs: Number(argument("timeout-seconds", "120")) * 1000,
    });
    console.log(`candidate verified: ${manifest.files.length} files`);
    return;
  }
  throw new Error("choose --write or --verify");
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  await main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
