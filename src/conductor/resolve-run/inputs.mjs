export default async function resolveConductorRunInputs({
  env,
  log,
  retryUpstream,
  run,
  checkGitHubRateLimit,
  checkDockerHubPreflight,
  resolveBaseImageDigests,
  dockerAuthFile,
  isDockerHubReference,
  defaultBaseImages,
  assertFloatingBaseImageReferences,
  dateStamp,
  buildLanes,
  force,
  packageCheckpointInputsMatch,
  isImageCheckpointValid,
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
    .sort((a, b) => String(a.published_at).localeCompare(String(b.published_at)))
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
  ).stdout.split(/\s+/)[0];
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
    ).stdout.split(/\s+/)[0];
  const rollingCommit = (
    await retryUpstream("Gluster devel branch", () =>
      run("git", ["ls-remote", "https://github.com/gluster/glusterfs.git", "refs/heads/devel"], {
        capture: true,
        timeout: 30000,
      }),
    )
  ).stdout.split(/\s+/)[0];
  const baseImages = JSON.parse(
    env("CONDUCTOR_BASE_IMAGES_JSON", JSON.stringify(defaultBaseImages)),
  );
  assertFloatingBaseImageReferences(baseImages);
  const dockerHubQuota = await checkDockerHubPreflight(Object.values(baseImages), log);
  if (dockerHubQuota.checked)
    log("Docker Hub quota", `${dockerHubQuota.remaining}/${dockerHubQuota.limit} remaining`);
  const baseImageDigests = await resolveBaseImageDigests(baseImages, {
    run,
    retryUpstream,
    dockerAuthFile,
    isDockerHubReference,
  });
  const inputs = {
    stableTag,
    sourceCommit,
    rollingCommit,
    baseImages,
    baseImageDigests,
    checked: new Date().toISOString(),
  };
  log(
    "upstream check complete",
    `stable=${stableTag} stable_commit=${sourceCommit.slice(0, 12)} rolling_commit=${rollingCommit.slice(0, 12)}`,
  );
  const allLanes = buildLanes({ stableTag, sourceCommit, rollingCommit, date: dateStamp() });
  const selectedLaneIds = env(
    "CONDUCTOR_LANES",
    "epel10-stable,debian-stable,ubuntu-stable,epel10-rolling,debian-rolling,ubuntu-rolling",
  )
    .split(",")
    .map((lane) => lane.trim())
    .filter(Boolean);
  const lanes = allLanes.filter((lane) => selectedLaneIds.includes(lane.id));
  if (!lanes.length) throw new Error(`no conductor lanes selected: ${selectedLaneIds.join(",")}`);
  log("lane selection", selectedLaneIds.join(","));
  const baseImageReference = (lane) => baseImages[lane.baseKey];
  const baseDigest = (lane) => baseImageDigests[lane.baseKey];
  const packageInputsMatch = (checkpoint, lane) =>
    !force && packageCheckpointInputsMatch(checkpoint, lane);
  const imageInputsMatch = ({
    checkpoint,
    lane,
    distribution,
    baseKey,
    provenanceExists,
    packageCandidate,
  }) =>
    isImageCheckpointValid({
      checkpoint,
      lane,
      distribution,
      baseImage: baseImages[baseKey],
      baseImageDigest: baseImageDigests[baseKey],
      packageCandidate:
        packageCandidate || checkpoint?.package_candidate || `${lane.id}-${lane.version}`,
      provenanceExists,
      force,
    });
  return {
    inputs,
    lanes,
    baseImages,
    baseImageDigests,
    baseImageReference,
    baseDigest,
    packageInputsMatch,
    imageInputsMatch,
  };
}
