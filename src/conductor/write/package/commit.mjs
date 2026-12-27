export default async function readPackagingCommit({ repoRoot, run }) {
  const result = await run("git", ["rev-parse", "HEAD"], { capture: true, cwd: repoRoot });
  return result.stdout.trim();
}
