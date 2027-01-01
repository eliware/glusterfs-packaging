import { createHash } from "node:crypto";

const hash = (data) => createHash("sha256").update(data).digest("hex");
const entry = (name, data) => ({ name, data, sha256: hash(data) });
const pkg = entry("glusterfs-cli-1.rpm", Buffer.from("x"));
const index = entry("SHA256SUMS", Buffer.from(pkg.sha256 + "  " + pkg.name));
const outputs = [pkg, index].map((file) => ({
  path: file.name,
  sha256: file.sha256,
  size: file.data.length,
}));
const proof = {
  request_id: "123",
  lane: "epel10-stable",
  attempt: 1,
  inputs: { format: "rpm", package_version: "1" },
  source_commit: "abc",
  outputs,
};
const bundle = { schema: 1, request_id: "123", lane: "epel10-stable", attempt: 1, files: outputs };
const environment = {
  CONDUCTOR_SMOKE_STAGE: "smoke-1",
  CONDUCTOR_SMOKE_LANE: bundle.lane,
  CONDUCTOR_SMOKE_REQUEST_ID: "123",
  CONDUCTOR_SMOKE_ATTEMPT: "1",
  CONDUCTOR_SOURCE_REVISION: "abc",
  CONDUCTOR_SMOKE_CANDIDATE_DIGEST: "sha256:" + hash(JSON.stringify(outputs)),
  SMOKE_DISTRIBUTION: "centos-stream-10",
};
const files = [
  pkg,
  index,
  ...Object.entries({
    "bundle.json": bundle,
    "result.json": { build: proof },
    "build-proof.json": proof,
    "build-proof.json.asc": "signature",
    "build.log": "log",
    ".candidate-manifest.json": {},
    ".candidate-ready.json": {},
  }).map(([name, value]) => entry(name, Buffer.from(JSON.stringify(value)))),
];
export { entry, pkg, index, environment, files };
