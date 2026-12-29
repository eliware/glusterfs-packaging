import path from "node:path";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import isGlusterPackageName from "./package/name.mjs";

const hash = (data) => createHash("sha256").update(data).digest("hex");

function parseDebIndex(index) {
  const stanzas = gunzipSync(index).toString("utf8").trim().split(/\n\n+/);
  return stanzas.filter(Boolean).map((stanza) => {
    const fields = {};
    let previousField;
    for (const line of stanza.split("\n")) {
      if (/^[ \t]/.test(line)) {
        if (!previousField) throw new Error("DEB repository index has malformed continuation data");
        continue;
      }
      const match = /^([A-Za-z0-9-]+):\s*(.*)$/.exec(line);
      if (!match || Object.hasOwn(fields, match[1]))
        throw new Error("DEB repository index has malformed package metadata");
      fields[match[1]] = match[2];
      previousField = match[1];
    }
    return fields;
  });
}

export default function verifyDebMetadata({ files, lane }) {
  const suiteByDistribution = { debian: "bookworm", ubuntu: "noble" };
  if (suiteByDistribution[lane.distribution] !== lane.suite)
    throw new Error("DEB operating system and suite do not match the requested lane");
  const indexPath = "dists/stable/main/binary-amd64/Packages.gz";
  const index = files.find(({ name }) => name === indexPath);
  if (!index) throw new Error("DEB output has no amd64 repository index");
  const packages = files.filter(({ name }) => name.endsWith(".deb"));
  const byName = new Map(packages.map((file) => [file.name, file]));
  const indexed = new Set();
  for (const record of parseDebIndex(index.data)) {
    if (!isGlusterPackageName(record.Package))
      throw new Error("DEB package identity does not match GlusterFS");
    if (record.Version !== lane.packageVersion || record.Architecture !== "amd64")
      throw new Error("DEB package version or architecture does not match the requested lane");
    const rawFilename = (record.Filename || "").replace(/^\.\//, "");
    const filename = path.posix.normalize(rawFilename);
    if (
      !rawFilename ||
      path.posix.isAbsolute(rawFilename) ||
      filename !== rawFilename ||
      filename === ".." ||
      filename.startsWith("../")
    )
      throw new Error("DEB repository index has an unsafe package path");
    const file = byName.get(filename);
    if (!file || indexed.has(filename))
      throw new Error("DEB repository index has an unsafe package path");
    if (Number(record.Size) !== file.data.length || record.SHA256 !== hash(file.data))
      throw new Error(`DEB repository index does not match package bytes: ${filename}`);
    indexed.add(filename);
  }
  if (!packages.length || indexed.size !== packages.length)
    throw new Error("DEB repository index does not list the exact package set");
}
