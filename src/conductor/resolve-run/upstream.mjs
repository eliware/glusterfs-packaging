export default async function resolveUpstreamInputs({
  retryUpstream,
  run,
  checkGitHubRateLimit,
  log,
}) {
  const githubQuota = await checkGitHubRateLimit();
  if (githubQuota.checked)
    log(
      "GitHub API quota",
      `${githubQuota.remaining}/${githubQuota.limit} remaining reset=${new Date(githubQuota.reset * 1000).toISOString()}`,
    );
  const releases = JSON.parse(
    (
      await retryUpstream("Gluster release API", () =>
        run(
          "curl",
          [
            "--fail",
            "--silent",
            "--show-error",
            "--retry",
            "0",
            "https://api.github.com/repos/gluster/glusterfs/releases?per_page=100",
          ],
          { capture: true, timeout: 30000 },
        ),
      )
    ).stdout,
  );
  const stableTag = releases
    .filter((item) => !item.draft && !item.prerelease && /^v\d+\.\d+$/.test(item.tag_name))
    .sort((a, b) => {
      const aPublished = Date.parse(a.published_at || "");
      const bPublished = Date.parse(b.published_at || "");
      if (Number.isFinite(aPublished) && Number.isFinite(bPublished) && aPublished !== bPublished)
        return aPublished - bPublished;
      return a.tag_name.localeCompare(b.tag_name, "en", { numeric: true });
    })
    .at(-1)?.tag_name;
  if (!stableTag) throw new Error("no stable GlusterFS release found");
  const tagCommit = (
    await retryUpstream(`Gluster tag ${stableTag}`, () =>
      run(
        "git",
        ["ls-remote", "https://github.com/gluster/glusterfs.git", `refs/tags/${stableTag}^{}`],
        { capture: true, timeout: 30000 },
      ),
    )
  ).stdout
    .trim()
    .split(/\s+/)[0];
  const sourceCommit =
    tagCommit ||
    (
      await retryUpstream(`Gluster tag ${stableTag}`, () =>
        run(
          "git",
          ["ls-remote", "https://github.com/gluster/glusterfs.git", `refs/tags/${stableTag}`],
          { capture: true, timeout: 30000 },
        ),
      )
    ).stdout
      .trim()
      .split(/\s+/)[0];
  const rollingCommit = (
    await retryUpstream("Gluster devel branch", () =>
      run("git", ["ls-remote", "https://github.com/gluster/glusterfs.git", "refs/heads/devel"], {
        capture: true,
        timeout: 30000,
      }),
    )
  ).stdout
    .trim()
    .split(/\s+/)[0];
  if (!/^[a-f0-9]{40}$/i.test(sourceCommit))
    throw new Error(`could not resolve Gluster tag ${stableTag} to a commit`);
  if (!/^[a-f0-9]{40}$/i.test(rollingCommit))
    throw new Error("could not resolve Gluster devel to a commit");
  log(
    "upstream check complete",
    `stable=${stableTag} stable_commit=${sourceCommit.slice(0, 12)} rolling_commit=${rollingCommit.slice(0, 12)}`,
  );
  return { stableTag, sourceCommit, rollingCommit };
}
