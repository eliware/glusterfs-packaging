async function stable({ retryUpstream, run, checkGitHubRateLimit, log }) {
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
    .filter(
      (item) => !item.draft && !item.prerelease && /^v\d+\.\d+(?:\.\d+)?$/.test(item.tag_name),
    )
    .sort((a, b) => {
      const [leftMajor, leftMinor, leftPatch = 0] = a.tag_name.slice(1).split(".").map(Number);
      const [rightMajor, rightMinor, rightPatch = 0] = b.tag_name.slice(1).split(".").map(Number);
      return leftMajor - rightMajor || leftMinor - rightMinor || leftPatch - rightPatch;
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
  if (!/^[a-f0-9]{40}$/i.test(sourceCommit))
    throw new Error(`could not resolve Gluster tag ${stableTag} to a commit`);
  return { stableTag, sourceCommit };
}

async function rolling({ retryUpstream, run }) {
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
  if (!/^[a-f0-9]{40}$/i.test(rollingCommit))
    throw new Error("could not resolve Gluster devel to a commit");
  return { rollingCommit };
}

export default async function resolveUpstreamInputs(options) {
  const { selected = ["epel10-stable", "epel10-rolling"], log } = options;
  const inputs = {};
  const failures = new Map();
  for (const [id, resolve] of [
    ["epel10-stable", stable],
    ["epel10-rolling", rolling],
  ]) {
    if (!selected.includes(id)) continue;
    try {
      Object.assign(inputs, await resolve(options));
    } catch (error) {
      failures.set(id, error);
    }
  }
  if (!Object.keys(inputs).length) throw failures.values().next().value;
  log("upstream check complete", JSON.stringify(inputs));
  return { ...inputs, failures };
}
