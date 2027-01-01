export default function buildLanes({ stableTag = "", sourceCommit, rollingCommit = "", date }) {
  const stableVersion = stableTag.slice(1);
  const rollingVersion = `${date}-${rollingCommit.slice(0, 12)}`;
  return [
    {
      id: "epel10-stable",
      format: "rpm",
      channel: "stable",
      distribution: "epel10",
      baseKey: "centos",
      sourceRef: stableTag,
      sourceCommit,
      version: stableVersion,
      packageVersion: stableVersion,
    },
    {
      id: "epel10-rolling",
      format: "rpm",
      channel: "preview",
      distribution: "epel10",
      baseKey: "centos",
      sourceRef: "devel",
      sourceCommit: rollingCommit,
      version: rollingVersion,
      packageVersion: `${date}-0.git${rollingCommit.slice(0, 12)}`,
    },
  ];
}
