export default async function synchronizeLiveRepository({
  liveRoot,
  root,
  remote,
  branch,
  execute,
  log,
}) {
  if (!liveRoot) return;
  const expected = (
    await execute("git", ["rev-parse", "HEAD"], { cwd: root, capture: true })
  ).stdout.trim();
  const liveGit = (args) => execute("git", args, { cwd: liveRoot, capture: true });
  const status = await liveGit(["status", "--porcelain=v1"]);
  if (status.stdout.trim()) throw new Error("live repository has local changes");
  await liveGit(["pull", "--ff-only", remote, branch]);
  const actual = (await liveGit(["rev-parse", "HEAD"])).stdout.trim();
  if (!expected || actual !== expected)
    throw new Error(`live repository commit ${actual} does not match staging commit ${expected}`);
  log(`[repo-git] live repository synchronized to ${actual}`);
}
