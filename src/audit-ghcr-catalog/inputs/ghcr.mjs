import parseGhcrImages from "../parse-images.mjs";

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
        return parseGhcrImages(result.stdout, packageName, owner);
      }),
    )
  ).flat();
}
