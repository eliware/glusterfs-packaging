import path from "node:path";
import { readFile, readdir } from "node:fs/promises";
import { parseJson } from "../serialization.mjs";

export default async function collectFailureTargets(directory, dependencies = {}) {
  const { list = readdir, read = readFile, parse = parseJson } = dependencies;
  const failures = new Map();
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
      else if (entry.name === "failure-record.json") {
        const record = parse(await read(file, "utf8"), file);
        if (record?.lane && record?.distribution && record?.package_candidate)
          failures.set(
            `${record.package_candidate}:${record.distribution}`,
            record.failed_at || null,
          );
      }
    }
  };
  await walk(directory);
  return failures;
}
