import { jest } from "@jest/globals";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

export const lane = {
  id: "epel10-stable",
  format: "rpm",
  channel: "stable",
  sourceRef: "v12.0",
  sourceCommit: "a".repeat(40),
  version: "12.0",
  packageVersion: "12.0",
  distribution: "epel10",
  suite: "",
};
export const builderImage = `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"b".repeat(64)}`;
const debPackage = Buffer.from("deb");
const debPackageHash = createHash("sha256").update(debPackage).digest("hex");
const debIndex = gzipSync(
  [
    "Package: glusterfs",
    "Version: 12.0-1",
    "Architecture: amd64",
    "Filename: glusterfs_12.0_amd64.deb",
    `Size: ${debPackage.length}`,
    `SHA256: ${debPackageHash}`,
    "",
  ].join("\n"),
);
const fileData = new Map([
  ["/tmp/candidate.build-123-1/glusterfs-12.0-0.x86_64.rpm", Buffer.from("rpm")],
  ["/tmp/candidate.build-123-1/repodata/repomd.xml", Buffer.from("metadata")],
  ["/tmp/candidate.build-123-1/glusterfs_12.0_amd64.deb", debPackage],
  ["/tmp/candidate.build-123-1/dists/stable/main/binary-amd64/Packages.gz", debIndex],
]);
const dirEntries = {
  "/tmp/candidate.build-123-1": ["glusterfs-12.0-0.x86_64.rpm", "repodata"],
  "/tmp/candidate.build-123-1/repodata": ["repomd.xml"],
  "/tmp/candidate.build-123-1/dists": ["stable"],
  "/tmp/candidate.build-123-1/dists/stable": ["main"],
  "/tmp/candidate.build-123-1/dists/stable/main": ["binary-amd64"],
  "/tmp/candidate.build-123-1/dists/stable/main/binary-amd64": ["Packages.gz"],
};
export const entry = (name) => ({
  name,
  isFile: () => !["repodata", "dists", "stable", "main", "binary-amd64"].includes(name),
  isDirectory: () => ["repodata", "dists", "stable", "main", "binary-amd64"].includes(name),
  isSymbolicLink: () => false,
});
export const createInput = (overrides = {}) => {
  const generatedFiles = new Map(fileData);
  const customReaddir = overrides.readdir;
  const rootReads = new Map();
  const metadataEntries = [
    ".candidate-manifest.json",
    ".candidate-ready.json",
    "build.log",
    "build-proof.json",
    "build-proof.json.asc",
    "bundle.json",
    "result.json",
  ];
  const readdir = jest.fn(async (directory) => {
    const stableDirectory = directory.replace(/\.build-\d+-\d+/, ".build-123-1");
    const rows = customReaddir
      ? await customReaddir(directory)
      : (dirEntries[stableDirectory] || []).map(entry);
    if (!directory.includes("/repodata") && !directory.includes("/dists")) {
      const reads = (rootReads.get(directory) || 0) + 1;
      rootReads.set(directory, reads);
      if (reads > 1) return [...rows, ...metadataEntries.map(entry)];
    }
    return rows;
  });
  const reservation = {
    id: "buildkit-a",
    endpoint: "tcp://buildkit-a.example.org:1234",
    serverName: "buildkit-a.example.org",
    caFile: "/secrets/ca.pem",
    certFile: "/secrets/client.pem",
    keyFile: "/secrets/key.pem",
    signal: new AbortController().signal,
    verify: jest.fn(async () => {}),
    release: jest.fn(async () => {}),
    exclude: jest.fn(async () => {}),
    abandon: jest.fn(),
  };
  const input = {
    lane,
    fields: {
      channel: "stable",
      candidate_dir: "/tmp/candidate",
      workspace_dir: "/tmp/workspace",
      conductor_run_id: "555",
    },
    sourceRoot: "/app",
    nodeRuntimeImage: "ghcr.io/eliware/centos10-node26:latest",
    nodeRuntimeDigest: `sha256:${"e".repeat(64)}`,
    env: jest.fn((name, fallback) =>
      name === "CONDUCTOR_SOURCE_REVISION"
        ? "c".repeat(40)
        : name === "RPM_BUILDER_IMAGE"
          ? builderImage
          : fallback,
    ),
    createRequestId: jest.fn(() => "123"),
    pendingBuild: undefined,
    schedule: (task) => task(),
    verifyStorage: jest.fn(() => "fixture:/volume"),
    verifyAuthority: jest.fn(),
    dispatch: jest.fn(async ({ record }) => {
      const identity = {
        job_uid: "job",
        pod_uid: "pod",
        run_id: "555",
        bundle_sha256: "d".repeat(64),
      };
      await record(identity);
      return identity;
    }),
    reserveBuildWorker: jest.fn(async () => reservation),
    createBuildContext: jest.fn(async ({ contextRoot }) => ({
      context: contextRoot,
      dockerfile: `${contextRoot}/containers/workflow-package-build.Dockerfile`,
    })),
    runBuildctl: jest.fn(async () => {}),
    run: jest.fn(async (command) =>
      command === "rpm" ? { stdout: "glusterfs\n12.0\n0.0.el10\nx86_64\nlinux\n" } : { stdout: "" },
    ),
    mkdir: jest.fn(async () => {}),
    exists: jest.fn(async () => false),
    stat: jest.fn(async (file) => ({
      size:
        (
          generatedFiles.get(file) ||
          generatedFiles.get(file.replace(/\.build-\d+-\d+/, ".build-123-1"))
        )?.length || 1,
    })),
    readFile: jest.fn(
      async (file) =>
        generatedFiles.get(file) ||
        generatedFiles.get(file.replace(/\.build-\d+-\d+/, ".build-123-1")) ||
        Buffer.from("build log"),
    ),
    rm: jest.fn(async () => {}),
    writeFile: jest.fn(async (file, data) => generatedFiles.set(file, Buffer.from(data))),
    rename: jest.fn(async () => {}),
    runSmokePackage: jest.fn(async () => ({ passed: true })),
    signBuildProof: jest.fn(async ({ candidateDir, proof, writeFile }) => {
      await writeFile(`${candidateDir}/build-proof.json`, `${JSON.stringify(proof)}\n`);
      await writeFile(`${candidateDir}/build-proof.json.asc`, "signature");
    }),
    verifyBuildProof: jest.fn(async () => true),
    refreshCandidateManifest: jest.fn(async () => {}),
    recordPendingBuild: jest.fn(async () => {}),
    recordSmokePassed: jest.fn(async () => {}),
    reservation,
    ...overrides,
    readdir,
  };
  return input;
};
