import { readFile, readdir } from "node:fs/promises";
import { default as parseJson } from "../serialization/parse-json.mjs";
import catalogEntries from "./entries.mjs";
import imageTarget from "./image-target.mjs";

export default async function collectFailureTargets(directory, dependencies = {}) {
  const { list = readdir, read = readFile, parse = parseJson } = dependencies;
  const failures = new Map();
  for await (const { entry, file } of catalogEntries(directory, list)) {
    if (entry.name === "failure-record.json") {
      const record = parse(await read(file, "utf8"), file);
      if (record?.lane) {
        const target = imageTarget({ ...record, candidate: record.package_candidate });
        if (
          target &&
          record.failed_at &&
          (!failures.get(target) || record.failed_at > failures.get(target))
        )
          failures.set(target, record.failed_at);
      }
    }
  }
  return failures;
}
