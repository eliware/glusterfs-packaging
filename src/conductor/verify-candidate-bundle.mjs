import { createHash } from "node:crypto";
import path from "node:path";
import validateCandidateArchiveEntry from "./candidate-archive/policy.mjs";

export default function verifyCandidateBundle({ entries, expected, maximumBytes = 8 * 1024 ** 3 }) {
  if (!Array.isArray(entries) || entries.length === 0)
    throw new Error("candidate bundle has no entries");
  const names = new Set();
  let totalBytes = 0;
  for (const entry of entries) {
    validateCandidateArchiveEntry({
      name: entry.name,
      type: entry.type,
      data: entry.data,
      totalBytes,
      maximumBytes,
      scope: "bundle",
    });
    if (names.has(entry.name)) throw new Error("candidate bundle contains duplicate paths");
    names.add(entry.name);
    totalBytes += entry.data.length;
    const digest = createHash("sha256").update(entry.data).digest("hex");
    if (digest !== entry.sha256) throw new Error(`candidate bundle hash mismatch: ${entry.name}`);
  }
  const manifestEntry = entries.find(({ name }) => name === "bundle.json");
  if (!manifestEntry) throw new Error("candidate bundle has no manifest");
  let manifest;
  try {
    manifest = JSON.parse(manifestEntry.data.toString("utf8"));
  } catch {
    throw new Error("candidate bundle manifest is invalid JSON");
  }
  if (!Array.isArray(manifest.files) || manifest.files.length === 0)
    throw new Error("candidate bundle manifest has no file list");
  const expectedNames = new Set(["bundle.json"]);
  for (const [key, value] of Object.entries(expected))
    if (manifest[key] !== value)
      throw new Error(`candidate bundle ${key} does not match the request`);
  for (const item of manifest.files) {
    try {
      validateCandidateArchiveEntry({
        name: item.name,
        type: "file",
        data: Buffer.from(""),
        scope: "bundle",
        maximumBytes: Infinity,
      });
    } catch {
      throw new Error("candidate bundle manifest references a missing or unsafe file");
    }
    if (!names.has(item.name))
      throw new Error("candidate bundle manifest references a missing or unsafe file");
    if (expectedNames.has(item.name))
      throw new Error("candidate bundle manifest contains duplicate paths");
    expectedNames.add(item.name);
    const actual = entries.find((entry) => entry.name === item.name);
    if (actual.sha256 !== item.sha256)
      throw new Error(`candidate bundle hash mismatch: ${item.name}`);
  }
  if (expectedNames.size !== names.size)
    throw new Error("candidate bundle contains files missing from its manifest");
  return { manifest, totalBytes, paths: [...names].map((name) => path.posix.normalize(name)) };
}
