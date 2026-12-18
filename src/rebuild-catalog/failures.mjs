import { readFile, readdir } from "node:fs/promises";
import { default as parseJson } from "../serialization/parse-json.mjs";
import catalogEntries from "./entries.mjs";

export default async function collectFailureTargets(directory, dependencies = {}) {
  const { list = readdir, read = readFile, parse = parseJson } = dependencies;
  const failures = new Map();
  for await (const { entry, file } of catalogEntries(directory, list)) {
    if (entry.name === "failure-record.json") {
      const record = parse(await read(file, "utf8"), file);
      if (record?.lane && record?.distribution && record?.package_candidate)
        failures.set(
          `${record.package_candidate}:${record.distribution}`,
          record.failed_at || null,
        );
    }
  }
  return failures;
}
