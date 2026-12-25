import { createHash } from "node:crypto";
import path from "node:path";

const safeName = (value) => {
  if (!value || value.startsWith("/") || value.includes("\\")) return false;
  return value.split("/").every((part) => part && part !== "." && part !== "..");
};

export default function verifyCandidateBundle({ entries, expected, maximumBytes = 8 * 1024 ** 3 }) {
  if (!Array.isArray(entries) || entries.length === 0)
    throw new Error("candidate bundle has no entries");
  const names = new Set();
  let totalBytes = 0;
  for (const entry of entries) {
    if (!safeName(entry.name)) throw new Error("candidate bundle contains an unsafe path");
    if (names.has(entry.name)) throw new Error("candidate bundle contains duplicate paths");
    names.add(entry.name);
    if (entry.type !== "file") throw new Error("candidate bundle contains a link or special file");
    if (!Buffer.isBuffer(entry.data)) throw new Error("candidate bundle entry has no file data");
    totalBytes += entry.data.length;
    if (totalBytes > maximumBytes) throw new Error("candidate bundle exceeds the size limit");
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
    if (!safeName(item.name) || !names.has(item.name))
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
