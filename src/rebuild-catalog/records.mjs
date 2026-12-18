import { readdir } from "node:fs/promises";
import { default as readMetadata } from "../metadata/io/read.mjs";
import catalogEntries from "./entries.mjs";

export default async function collectCatalogRecords(directory, dependencies = {}) {
  const { list = readdir, read = readMetadata } = dependencies;
  const records = [];
  for await (const { entry, file } of catalogEntries(directory, list)) {
    if (entry.isFile() && entry.name.endsWith(".json")) {
      const record = await read(file);
      if (record?.channel && record?.distribution && record?.version) records.push(record);
    }
  }
  return records;
}
