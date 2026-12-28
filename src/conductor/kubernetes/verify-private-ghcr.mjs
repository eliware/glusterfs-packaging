const releasePackages = new Set([
  "alma10-gluster",
  "centos10-gluster",
  "debian12-gluster",
  "glusterfs-packaging",
  "oracle10-gluster",
  "rocky10-gluster",
  "ubuntu24-gluster",
]);

const packageUrl = (repository) => {
  const [registry, owner, ...name] = repository.split("/");
  if (
    registry !== "ghcr.io" ||
    owner !== "eliware" ||
    !name.length ||
    name.some((part) => !/^[a-z0-9._-]+$/.test(part) || part === "." || part === "..")
  )
    throw new Error("image staging requires a separate eliware GHCR package");
  if (name.length === 1 && releasePackages.has(name[0]))
    throw new Error("image staging cannot target a release package");
  return `https://api.github.com/orgs/${owner}/packages/container/${encodeURIComponent(name.join("/"))}`;
};

export default async function verifyPrivateGhcr({
  repository,
  tokenFile,
  readFile,
  fetchImpl = fetch,
}) {
  if (!tokenFile) throw new Error("a GitHub token file is required to verify private GHCR staging");
  const token = (await readFile(tokenFile, "utf8")).trim();
  if (!token) throw new Error("the GitHub token file is empty");
  const response = await fetchImpl(packageUrl(repository), {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok)
    throw new Error(`cannot verify GHCR package visibility: HTTP ${response.status}`);
  const value = await response.json();
  if (value.package_type !== "container" || value.visibility !== "private")
    throw new Error("GHCR staging package must be private");
  return true;
}
