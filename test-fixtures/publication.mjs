import { hash } from "node:crypto";
import { gzipSync, zstdCompressSync } from "node:zlib";
import build from "../src/conductor/run/package/buildkit/proof.mjs";
import targets from "../src/package/validation/targets.mjs";
import merge from "../src/package/validation/merge/validation.mjs";
import paths from "../src/conductor/package/paths.mjs";
import { SIGNED_CHECKS, PACKAGE_CHECKS } from "../src/validation-schema/checks.mjs";

export default function fixture(
  distribution = "debian",
  mode = "stable",
  job = { job_uid: "job", pod_uid: "pod", run_id: "1234", bundle_sha256: "a".repeat(64) },
) {
  const rpm = distribution === "epel10";
  const format = rpm ? "rpm" : "deb";
  const suite = { debian: "bookworm", ubuntu: "noble", epel10: "" }[distribution];
  const id = distribution + "-" + (mode === "stable" ? "stable" : "rolling");
  const lane = {
    id,
    distribution,
    suite,
    format,
    channel: mode,
    version: "11.2",
    packageVersion: "11.2",
    sourceRef: "devel",
    sourceCommit: "a".repeat(40),
  };
  const files = new Map();
  const sha = (data) => hash("sha256", data);
  const add = (name, value = "test") => {
    const data = Buffer.from(
      typeof value === "object" && !Buffer.isBuffer(value) ? JSON.stringify(value) : value,
    );
    files.set(name, { name, data, sha256: sha(data) });
  };
  const pkg = rpm ? "glusterfs.rpm" : "pool/main/glusterfs.deb";
  add(pkg);
  if (rpm) {
    const locations = ["primary", "other", "filelists"].map((type) => {
      const content =
        type === "primary"
          ? zstdCompressSync(
              '<package type="rpm"><checksum type="sha256" pkgid="YES">' +
                sha("test") +
                '</checksum><location href="' +
                pkg +
                '"/></package>',
            )
          : type;
      const name = "repodata/" + sha(content) + "-" + type + ".xml.zst";
      add(name, content);
      return 'href="' + name + '"';
    });
    add("repodata/repomd.xml", locations.join(" "));
    add("SHA256SUMS", sha("test") + "  " + pkg);
  } else {
    const index = "dists/stable/main/binary-amd64/Packages";
    add(index);
    add(index + ".xz");
    add(
      index + ".gz",
      gzipSync(
        "Package: glusterfs\nVersion: 11.2\nArchitecture: amd64\nFilename: " +
          pkg +
          "\nSize: 4\nSHA256: " +
          sha("test") +
          "\n",
      ),
    );
    add("dists/stable/Release");
  }
  const builder_image = "builder@sha256:" + "b".repeat(64);
  const common = { request_id: "123", attempt: 1 };
  const revision = "e".repeat(40);
  const proof = build({
    job,
    requestId: "123",
    attempt: 1,
    lane,
    conductorRevision: revision,
    builderImage: builder_image,
    nodeRuntimeDigest: "sha256:" + "c".repeat(64),
    buildArgs: [],
    files: [...files.values()],
    log: "test",
  });
  const outputs = proof.outputs;
  const candidate = id + "-11.2";
  const repository = paths().packageRepositoryUrl(lane);
  const passed = { status: "passed" };
  const checks = Object.fromEntries(PACKAGE_CHECKS.map((key) => [key, passed]));
  const identity = { ...common, run_id: "1234", source_commit: lane.sourceCommit };
  const smoke2 = targets(lane).map((target_os) => ({
    ...identity,
    target_os,
    stage: "smoke-2",
    validation: {
      run_id: "1234",
      stage: "smoke-2",
      checks: Object.fromEntries(SIGNED_CHECKS.map((key) => [key, passed])),
      distributions: [{ id: target_os, package_core: passed }],
    },
  }));
  const first = {
    ...identity,
    distribution,
    lane: id,
    stage: "smoke-1",
    package_format: format,
    candidate_digest: "sha256:" + sha(JSON.stringify(outputs)),
    checks,
    distributions: smoke2[0].validation.distributions,
  };
  const validation = merge(first, smoke2);
  const result = {
    package_format: format,
    channel: mode,
    distribution,
    suite,
    version: "11.2",
    package_version: "11.2",
    source_ref: lane.sourceRef,
    source_commit: lane.sourceCommit,
    builder_image,
    smoke_stage: "smoke-1",
    validation: first,
    build: proof,
  };
  const record = {
    kind: "package",
    run_id: "1234",
    lane: id,
    channel: mode,
    version: "11.2",
    package_version: "11.2",
    candidate_id: candidate,
    repository,
    provenance: repository + "provenance.json",
    source: { commit: lane.sourceCommit, ref: lane.sourceRef },
    packaging_commit: revision,
    build: proof,
    validation,
    smoke2,
  };
  const pending = {
    status: "smoke2-passed",
    source_commit: lane.sourceCommit,
    candidate_run_id: "1234",
    validation,
    smoke2,
    build: {
      ...result,
      ...common,
      candidate_digest: first.candidate_digest,
      conductor_revision: revision,
    },
  };
  add("build-proof.json", proof);
  add("bundle.json", { schema: 1, ...common, lane: id, files: outputs });
  add("result.json", result);
  add("build.log");
  add("build-proof.json.asc");
  add("RPM-GPG-KEY-ELIWARE-GLUSTER" + (rpm ? "" : ".asc"));
  add(rpm ? "SHA256SUMS.asc" : "dists/stable/InRelease");
  add(rpm ? "repodata/repomd.xml.asc" : "dists/stable/Release.gpg");
  add("validation.json", validation);
  const list = [...files.values()].map(({ name, data, sha256 }) => ({
    path: name,
    bytes: data.length,
    sha256,
  }));
  add(".candidate-manifest.json", { schema: 1, package_dir: ".", files: list });
  add(".candidate-ready.json", {
    schema: 1,
    manifest: ".candidate-manifest.json",
    manifest_sha256: files.get(".candidate-manifest.json").sha256,
    file_count: list.length,
  });
  add(".packages-signed", format);
  add(".provenance-record.json", record);
  add("smoke-2.json", smoke2);
  return {
    files,
    add,
    mode,
    candidate,
    lane,
    outputs,
    pkg,
    pending,
    json: (name) => JSON.parse(files.get(name).data),
  };
}
