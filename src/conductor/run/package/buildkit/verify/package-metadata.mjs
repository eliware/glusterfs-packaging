import path from "node:path";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";

const packageName = /^(?:glusterfs[a-z0-9+_.-]*|libgf[a-z0-9+_.-]*|python3-gluster)$/;
const hash = (data) => createHash("sha256").update(data).digest("hex");

function expectedRpmVersion(packageVersion) {
  const rolling = /^(\d{4}\.\d{2}\.\d{2})-0\.git([a-f0-9]+)$/i.exec(packageVersion);
  if (rolling) return { version: rolling[1], release: `0.git${rolling[2]}` };
  if (/^\d+\.\d+(?:\.\d+)?$/.test(packageVersion)) return { version: packageVersion, release: "0" };
  throw new Error("RPM package version does not match the requested lane");
}

async function verifyRpm({ root, files, lane, run }) {
  const expected = expectedRpmVersion(lane.packageVersion);
  const packages = files.filter(({ name }) => name.endsWith(".rpm"));
  if (!packages.length) throw new Error("RPM output has no packages");
  for (const file of packages) {
    const query = await run(
      "rpm",
      [
        "-qp",
        "--queryformat",
        "%{NAME}\n%{VERSION}\n%{RELEASE}\n%{ARCH}\n%{OS}\n",
        path.join(root, file.name),
      ],
      { capture: true, timeout: 30_000 },
    );
    const [name, version, release, architecture, operatingSystem] = query.stdout
      .trimEnd()
      .split("\n");
    if (!packageName.test(name || ""))
      throw new Error("RPM package identity does not match GlusterFS");
    if (version !== expected.version || release !== expected.release)
      throw new Error("RPM package version does not match the requested lane");
    if (architecture !== "x86_64" || operatingSystem !== "linux")
      throw new Error("RPM package platform does not match the requested lane");
  }
}

function parseDebIndex(index) {
  const stanzas = gunzipSync(index).toString("utf8").trim().split(/\n\n+/);
  return stanzas.filter(Boolean).map((stanza) => {
    const fields = {};
    for (const line of stanza.split("\n")) {
      const match = /^([A-Za-z0-9-]+):\s*(.*)$/.exec(line);
      if (match) fields[match[1]] = match[2];
    }
    return fields;
  });
}

function verifyDeb({ files, lane }) {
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
    if (!packageName.test(record.Package || ""))
      throw new Error("DEB package identity does not match GlusterFS");
    if (record.Version !== lane.packageVersion || record.Architecture !== "amd64")
      throw new Error("DEB package version or architecture does not match the requested lane");
    const filename = path.posix.normalize((record.Filename || "").replace(/^\.\//, ""));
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

export default async function verifyPackageMetadata({ lane, root, files, run }) {
  if (lane.format === "rpm") await verifyRpm({ root, files, lane, run });
  else if (lane.format === "deb") verifyDeb({ files, lane });
  else throw new Error(`unsupported package format: ${lane.format}`);
}
