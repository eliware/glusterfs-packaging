import { expect, jest, test } from "@jest/globals";
import writePackageBuildResult from "../../../src/conductor/workflow/result-writer.mjs";

test("writes build results and the integrity manifest", async () => {
  const written = new Map([["/candidate.build.log", Buffer.from("build log")]]);
  const write = jest.fn(async (file, data) => written.set(file, Buffer.from(data)));
  const writeManifest = jest.fn(async () => {});
  const manifest = await writePackageBuildResult({
    environment: {
      PACKAGE_FORMAT: "rpm",
      GLUSTER_VERSION: "27.0.0",
      PACKAGE_VERSION: "27.0.0-1",
      TARGET_OS: "el10",
      CHANNEL: "stable",
      SOURCE_REF: "v27.0.0",
    },
    builderImage: "builder@sha256:digest",
    sourceCommit: "a".repeat(40),
    outputRoot: "/candidate",
    requestId: "request-1",
    lane: "rpm-stable",
    workflowRevision: "b".repeat(40),
    conductorRevision: "c".repeat(40),
    runId: "run-1",
    attempt: 1,
    read: async (file) => written.get(file) || Buffer.from("package"),
    write,
    writeManifest,
    readdir: async () => [
      {
        name: "package.rpm",
        isSymbolicLink: () => false,
        isDirectory: () => false,
        isFile: () => true,
      },
    ],
    stat: async () => ({ size: 7 }),
  });
  expect(manifest).toMatchObject({
    request_id: "request-1",
    lane: "rpm-stable",
    files: [{ name: "package.rpm", sha256: expect.any(String) }],
  });
  expect(writeManifest).toHaveBeenCalledWith({
    candidateDir: "/candidate",
    packageDir: "/candidate",
  });
  expect(write).toHaveBeenCalledWith(
    "/candidate/result.json",
    expect.stringContaining('"package_format": "rpm"'),
  );
  expect(written.has("/candidate/bundle.json")).toBe(true);
});
