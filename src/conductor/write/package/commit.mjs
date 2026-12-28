export default async function readPackagingCommit({ repoRoot, run }) {
  const revision = process.env.CONDUCTOR_SOURCE_REVISION;
  if (revision) {
    if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error("Invalid CONDUCTOR_SOURCE_REVISION");
    return revision;
  }
  const result = await run("git", ["rev-parse", "HEAD"], { capture: true, cwd: repoRoot });
  return result.stdout.trim();
}
