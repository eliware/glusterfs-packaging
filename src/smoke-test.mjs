import assert from "node:assert/strict";
import { hash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export default function smokeTest(env) {
  const root = env.PACKAGE_DIR;
  const read = (name, limit) => {
    const file = path.join(root, name);
    const info = lstatSync(file);
    assert(info.isFile() && info.nlink === 1 && info.size <= limit);
    return readFileSync(file);
  };
  const bundle = JSON.parse(read("bundle.json", 4 * 1024 ** 2));
  const proof = JSON.parse(read("build-proof.json", 4 * 1024 ** 2));
  const identity = {
    run_id: env.CONDUCTOR_RUN_ID,
    lane: env.CONDUCTOR_SMOKE_LANE,
    request_id: env.CONDUCTOR_SMOKE_REQUEST_ID,
    attempt: Number(env.CONDUCTOR_SMOKE_ATTEMPT),
    distribution: env.CONDUCTOR_SMOKE_DISTRIBUTION,
    stage: env.CONDUCTOR_SMOKE_STAGE,
    source_commit: env.CONDUCTOR_SOURCE_REVISION,
    candidate_digest: env.CONDUCTOR_SMOKE_CANDIDATE_DIGEST,
  };
  assert.equal(identity.stage, "smoke-test");
  assert.equal(env.PACKAGE_FORMAT, "rpm");
  assert.equal(proof.provider, "conductor");
  assert.equal(proof.inputs.job.run_id, identity.run_id);
  assert.equal(proof.source_commit, identity.source_commit);
  for (const field of ["lane", "request_id", "attempt"]) {
    assert.equal(bundle[field], identity[field]);
    assert.equal(proof[field], identity[field]);
  }
  assert.equal(bundle.schema, 1);
  assert.deepEqual(bundle.files, proof.outputs);
  assert.equal("sha256:" + hash("sha256", JSON.stringify(bundle.files)), identity.candidate_digest);
  const required = new Set([
    "glusterfs",
    "glusterfs-server",
    "glusterfs-cli",
    "glusterfs-fuse",
    "glusterfs-selinux",
  ]);
  const paths = new Set();
  let total = 0;
  for (const entry of bundle.files) {
    const name = entry.path;
    assert.match(name, /^(?:[\w.+~-]+\.rpm|SHA256SUMS|repodata\/[\w.-]+)$/);
    assert(!paths.has(name));
    paths.add(name);
    assert(Number.isSafeInteger(entry.size) && entry.size > 0);
    total += entry.size;
    assert(total <= 1024 ** 3);
    const bytes = read(name, entry.size);
    assert.equal(bytes.length, entry.size);
    assert.equal(hash("sha256", bytes), entry.sha256);
    if (!name.endsWith(".rpm")) continue;
    const header = execFileSync(
      "rpm",
      ["-qp", "--qf", "%{NAME}-%{VERSION}-%{RELEASE}.%{ARCH} %{NAME}", path.join(root, name)],
      { encoding: "utf8" },
    );
    const [id, pkg] = header.split(" ");
    if (!name.endsWith(".src.rpm")) {
      assert.equal(name, id + ".rpm");
      required.delete(pkg);
    }
  }
  assert.equal(required.size, 0);
  const passed = { status: "passed" };
  writeFileSync(
    env.SMOKE_RESULT,
    JSON.stringify({
      ...identity,
      metadata_version: "0.1.0",
      generated: new Date().toISOString(),
      package_format: "rpm",
      checks: { package_identity: passed, package_headers: passed },
      distributions: [{ id: "centos-stream-10", package_core: passed }],
    }),
    { flag: "wx" },
  );
}
