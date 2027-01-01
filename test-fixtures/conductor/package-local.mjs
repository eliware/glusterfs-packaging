import { jest } from "@jest/globals";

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
export const builderImage = `ghcr.io/eliware/glusterfs-packaging@sha256:${"b".repeat(64)}`;
const fileData = new Map([
  ["/tmp/candidate.build-123-1/glusterfs-12.0-0.x86_64.rpm", Buffer.from("rpm")],
  ["/tmp/candidate.build-123-1/repodata/repomd.xml", Buffer.from("metadata")],
]);
const dirEntries = {
  "/tmp/candidate.build-123-1": ["glusterfs-12.0-0.x86_64.rpm", "repodata"],
  "/tmp/candidate.build-123-1/repodata": ["repomd.xml"],
};
export const entry = (name) => ({
  name,
  isFile: () => !["repodata"].includes(name),
  isDirectory: () => ["repodata"].includes(name),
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
    if (!directory.includes("/repodata")) {
      const reads = (rootReads.get(directory) || 0) + 1;
      rootReads.set(directory, reads);
      if (reads > 1) return [...rows, ...metadataEntries.map(entry)];
    }
    return rows;
  });
  const input = {
    lane,
    fields: {
      channel: "stable",
      candidate_dir: "/tmp/candidate",
      workspace_dir: "/tmp/workspace",
      conductor_run_id: "555",
    },
    sourceRoot: "/app",
    env: jest.fn((name, fallback) =>
      name === "CONDUCTOR_SOURCE_REVISION"
        ? "c".repeat(40)
        : name === "CONDUCTOR_IMAGE"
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
    ...overrides,
    readdir,
  };
  return input;
};
