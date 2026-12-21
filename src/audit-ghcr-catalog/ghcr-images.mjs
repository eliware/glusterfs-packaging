export default async function readGhcrImages({ packages, owner, runImpl }) {
  return (
    await Promise.all(
      packages.map(async (packageName) => {
        const result = await runImpl(
          "gh",
          [
            "api",
            `orgs/${owner}/packages/container/${packageName}/versions?per_page=100`,
            "--paginate",
            "--jq",
            ".[] | select((.metadata.container.tags // []) | length > 0) | [.metadata.container.tags[], .name, .created_at] | @tsv",
          ],
          { capture: true },
        );
        return result.stdout
          .split("\n")
          .filter(Boolean)
          .map((line) => {
            const [tag, digest, createdAt] = line.split("\t");
            return {
              package: packageName,
              tag,
              digest,
              createdAt,
              reference: `ghcr.io/${owner}/${packageName}:${tag}`,
            };
          });
      }),
    )
  ).flat();
}
