import assert from "node:assert/strict";
import path from "node:path";
import { readdir, lstat } from "node:fs/promises";
import readMetadata from "../../metadata/io/read.mjs";
import generationDirectory from "../../repository-index/generation.mjs";

export default async function validateRoot(root, dependencies) {
  const { list, inspect, read, resolve } = {
    list: readdir,
    inspect: lstat,
    read: readMetadata,
    resolve: generationDirectory,
    ...dependencies,
  };
  const allowed = new Set(["metadata", "el10", "keys", "glusterfs-el10.repo", ".generations"]);
  const entries = (await list(root, { withFileTypes: true })).filter(
    (entry) => entry.name !== ".git",
  );
  for (const entry of entries)
    assert(allowed.has(entry.name) && !entry.isSymbolicLink(), "Unexpected repository entry");
  if (entries.every((entry) => entry.name === "metadata")) {
    const files = await list(path.join(root, "metadata"));
    assert(
      files.every((name) => name === "publication.lock"),
      "Expected an empty RPM repository",
    );
    return;
  }
  const get = async (name) => {
    const record = await read(path.join(root, name));
    assert.equal(record.schema, 1);
    return record;
  };
  const active = await get("metadata/active-generation.json");
  assert.match(active.generation, /^\d+$/);
  const generation = await get(".generations/" + active.generation + "/generation.json");
  assert.equal(generation.generation, active.generation);
  const catalog = await get("metadata/catalog.json");
  assert.equal(catalog.active_generation, active.generation);
  assert(!Object.hasOwn(catalog, "images"));
  assert(catalog.packages.length > 0);
  for (const item of catalog.packages) {
    assert.equal(item.package.format, "rpm");
    assert.equal(item.distribution, "epel10");
    assert.match(item.source.commit, /^[a-f0-9]{40}$/);
    const alias = path.join(root, item.rpm_repo.slice(0, -1));
    await resolve(root, alias, inspect);
    for (const file of [
      "SHA256SUMS",
      "SHA256SUMS.asc",
      "repodata/repomd.xml",
      "repodata/repomd.xml.asc",
    ])
      assert((await inspect(path.join(alias, file))).isFile());
  }
  const index = await get("metadata/repository-index.json");
  assert(index.directories["/"]);
}
