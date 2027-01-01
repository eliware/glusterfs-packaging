import { zstdDecompressSync } from "node:zlib";
import assert from "node:assert/strict";

export default function checkLayout({ files, json, lane, outputs }) {
  const manifest = json(".candidate-manifest.json");
  assert.deepEqual(json(".candidate-ready.json"), {
    schema: 1,
    manifest: ".candidate-manifest.json",
    manifest_sha256: files.get(".candidate-manifest.json").sha256,
    file_count: manifest.files.length,
  });
  assert.equal(manifest.schema, 1);
  assert.equal(manifest.package_dir, ".");
  const names = new Set();
  for (const entry of manifest.files) {
    const file = files.get(entry.path);
    assert(!names.has(entry.path));
    names.add(entry.path);
    if (entry.path !== "validation.json")
      assert.deepEqual(entry, { path: file.name, bytes: file.data.length, sha256: file.sha256 });
  }
  for (const item of [
    "result.json",
    "bundle.json",
    "build-proof.json",
    "build-proof.json.asc",
    "build.log",
    "validation.json",
  ])
    assert(names.has(item));
  assert.equal(files.get(".packages-signed").data.toString().trim(), lane.format);
  assert.equal(lane.format, "rpm");
  const publicFiles = new Set(["RPM-GPG-KEY-ELIWARE-GLUSTER"]);
  const packages = [];
  const metadata = ["repodata/repomd.xml", "SHA256SUMS"];
  const expected = new Set();
  for (const output of outputs) {
    const name = output.path;
    assert(!expected.has(name));
    expected.add(name);
    if (/^[\w.+~-]+\.rpm$/.test(name)) {
      packages.push(output);
      publicFiles.add(name);
    } else
      assert(
        metadata.includes(name) ||
          /^repodata\/[a-f0-9]{64}-(primary|other|filelists)\.xml\.zst$/.test(name),
      );
  }
  assert(packages.length);
  for (const name of metadata) {
    assert(expected.has(name));
    publicFiles.add(name);
  }

  publicFiles.add("SHA256SUMS.asc");
  publicFiles.add("repodata/repomd.xml.asc");
  const xml = files.get("repodata/repomd.xml").data.toString();
  const sums = packages.map(({ path }) => files.get(path).sha256 + "  " + path).sort();
  for (const type of ["primary", "filelists", "other"]) {
    const name = xml.match(
      new RegExp('href="(repodata/[a-f0-9]{64}-' + type + '\\.xml\\.zst)"'),
    )[1];
    assert.equal(files.get(name).sha256, name.slice(9, 73));
    if (type === "primary") {
      const primary = zstdDecompressSync(files.get(name).data, {
        maxOutputLength: 64 * 1024 * 1024,
      }).toString();
      const records = [...primary.matchAll(/<package type="rpm">([\s\S]*?)<\/package>/g)];
      assert.deepEqual(
        records
          .map(([, item]) => {
            const digest = item.match(
              /<checksum type="sha256" pkgid="YES">([a-f0-9]{64})<\/checksum>/,
            )[1];
            return digest + "  " + item.match(/<location href="([^"]+)"/)[1];
          })
          .sort(),
        sums,
      );
    }
    publicFiles.add(name);
  }
  assert.deepEqual(files.get("SHA256SUMS").data.toString().trim().split("\n").sort(), sums);
  for (const name of publicFiles) assert(names.has(name));
  for (const name of files.keys()) {
    if (
      /^(?:rpm|deb|repodata|dists|pool|SHA256SUMS)(?:[/.]|$)|\.(?:rpm|deb)$|^RPM-GPG-KEY/.test(name)
    )
      assert(publicFiles.has(name), "Unexpected package file");
  }
  return { publicFiles, packages, rpm: true };
}
