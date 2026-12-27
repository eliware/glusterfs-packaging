import readGhcrImages from "./ghcr-images.mjs";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
import { default as run } from "../lib/run.mjs";
import collectCatalogImages from "./collect-images.mjs";
import findOrphanImages from "./orphans.mjs";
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
  const ghcrImages = await readGhcrImages({ packages, owner, runImpl });
  const orphans = findOrphanImages(ghcrImages, catalogImages);
  return { catalogImages, ghcrImages, orphans };
}
