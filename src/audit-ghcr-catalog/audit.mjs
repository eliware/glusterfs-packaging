import path from "node:path";
import { readFile } from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
import { default as run } from "../lib/run.mjs";
import collectCatalogImages from "./collect-images.mjs";
export default async function auditCatalog({
  catalogFile = env(
    "CATALOG_FILE",
    path.join(env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"), "metadata/catalog.json"),
  ),
  owner = env("GHCR_OWNER", "eliware"),
  packages = env(
    "GHCR_PACKAGES",
    "alma10-gluster,centos10-gluster,debian12-gluster,oracle10-gluster,rocky10-gluster,ubuntu24-gluster",
  )
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
  readFileImpl = readFile,
  runImpl = run,
} = {}) {
  const catalog = JSON.parse(await readFileImpl(catalogFile, "utf8"));
  const catalogImages = collectCatalogImages(catalog);
  const ghcrImages = (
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
  const orphans = ghcrImages.filter(({ reference }) => !catalogImages.has(reference));
  return { catalogImages, ghcrImages, orphans };
}
