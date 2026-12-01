import path from "node:path";
import { readdir } from "node:fs/promises";
import { readMetadata } from "../metadata/io.mjs";

export default async function collectCatalogRecords(directory, dependencies = {}) {
  const { list = readdir, read = readMetadata } = dependencies;
  const records = [];
  const walk = async (current) => {
    let entries;
    try {
      entries = await list(current, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }
    for (const entry of entries) {
      const file = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && entry.name.endsWith(".json")) {
        const record = await read(file);
        if (record?.channel && record?.distribution && record?.version) records.push(record);
      }
    }
  };
  await walk(directory);
  return records;
}
