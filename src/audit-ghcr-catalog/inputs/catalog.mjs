import { readFile } from "node:fs/promises";
import collectCatalogImages from "../collect-images.mjs";

export default async function readCatalogImages({ catalogFile, readFileImpl = readFile }) {
  const catalog = JSON.parse(await readFileImpl(catalogFile, "utf8"));
  return collectCatalogImages(catalog);
}
