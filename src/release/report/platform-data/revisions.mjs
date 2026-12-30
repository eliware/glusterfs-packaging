const short = (value) => String(value).slice(0, 12);

export default function collectRevisions(results) {
  const versions = new Set();
  const commits = new Set();
  for (const result of results) {
    if (!["published", "fulfilled", "partial"].includes(result.status)) continue;
    const build = result.build || {};
    if (build.version) versions.add(`${build.channel || "release"} ${build.version}`);
    if (build.source_commit || result.source_commit)
      commits.add(short(build.source_commit || result.source_commit));
  }
  return {
    versions: [...versions],
    commits: [...commits],
  };
}
