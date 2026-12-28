const counts = (output, branch) => {
  const match = /^\s*(\d+)\s+(\d+)\s*$/.exec(output || "");
  if (!match) throw new Error(`Git history comparison failed for ${branch}`);
  const [localAhead, remoteAhead] = match.slice(1).map(Number);
  if (localAhead && remoteAhead)
    throw new Error(`local and remote Git histories diverged for ${branch}`);
  return { localAhead, remoteAhead };
};

export default async function syncGitBranch({ git, remote, branch, dirty = false, push = true }) {
  const compare = async () => {
    await git(["fetch", remote, branch]);
    return counts(
      (await git(["rev-list", "--left-right", "--count", "HEAD...FETCH_HEAD"])).stdout,
      branch,
    );
  };
  const advance = async () => {
    await git(["merge", "--ff-only", "FETCH_HEAD"]);
    const result = await compare();
    if (result.localAhead || result.remoteAhead)
      throw new Error(`Git fast-forward did not verify branch ${branch}`);
  };
  let history = await compare();
  if (dirty && history.remoteAhead)
    throw new Error(`remote branch ${branch} advanced while repository changes are pending`);
  if (!push) return;
  if (history.remoteAhead) {
    await advance();
    return;
  }
  if (!history.localAhead) return;
  let pushError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await git(["push", remote, `${branch}:${branch}`], { capture: false });
      history = await compare();
      if (!history.localAhead && !history.remoteAhead) return;
      if (!history.localAhead && history.remoteAhead) {
        await advance();
        return;
      }
      throw new Error(`Git push did not verify branch ${branch}`);
    } catch (error) {
      pushError = error;
      history = await compare();
      if (!history.localAhead && !history.remoteAhead) return;
      if (!history.localAhead && history.remoteAhead) {
        await advance();
        return;
      }
      if (attempt === 1)
        throw new AggregateError([pushError], `Git push remains uncertain for ${branch}`);
    }
  }
}
