import { createHash } from "node:crypto";
import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import generateRepositoryIndex from "../../src/generate-repository-index.mjs";
import writeReleaseManifest from "../../src/write/release-manifest.mjs";
import finalizePublication from "../../src/conductor/finalize-publication.mjs";
import completeConductorRun from "../../src/conductor/complete/conductor-run.mjs";
import cleanupConductorRun from "../../src/conductor/cleanup-run.mjs";
import createPublicationFileSystem from "../../test-fixtures/final-publication.mjs";
import registerVerifierCases from "../../test-fixtures/final-publication-cases.mjs";

const root = "/temporary/repository";
const metadata = path.join(root, "metadata");
const environment = { RELEASE_MANIFEST_SIGNING_KEY: "test-key" };
const createCompletion = (options = {}) => {
  const events = [];
  const fs = createPublicationFileSystem(root);
  const executeInteractive = jest.fn(async (_command, args) => {
    if (args.includes("--detach-sign")) {
      events.push("sign");
      if (options.failSigning) throw new Error("signing failed");
      const signature = args[args.indexOf("--output") + 1];
      const manifestFile = args.at(-1);
      const signatureBytes = createHash("sha256")
        .update(await fs.readFile(manifestFile))
        .digest("hex");
      fs.files.set(signature, Buffer.from(signatureBytes));
      if (options.changeAfterSigning)
        fs.files.set(
          path.join(metadata, "packages.json"),
          Buffer.from('{"schema":1,"packages":[1]}\n'),
        );
      return;
    }
    if (args.includes("--verify")) {
      events.push("verify-signature");
      const signature = await fs.readFile(args.at(-2), "utf8");
      const manifestBytes = await fs.readFile(args.at(-1));
      if (signature !== createHash("sha256").update(manifestBytes).digest("hex"))
        throw new Error("signature verification failed");
      return;
    }
    throw new Error(`unexpected GPG arguments: ${args.join(" ")}`);
  });
  const finalize = () =>
    finalizePublication({
      publicationRoot: root,
      generation: "generation-1",
      processEnv: environment,
      signal: new AbortController().signal,
      generateIndex: async (publishRoot) => {
        events.push("index");
        await generateRepositoryIndex(
          publishRoot,
          path.join(publishRoot, "metadata/repository-index.json"),
          {
            readDir: fs.readDir,
            lstat: fs.inspect,
            createReadStream: fs.createReadStream,
            readMetadata: fs.readMetadata,
            writeMetadata: fs.writeMetadata,
            log: jest.fn(),
          },
        );
        if (options.unsupportedIndexEntry) {
          const indexFile = path.join(publishRoot, "metadata/repository-index.json");
          const index = JSON.parse(await fs.readFile(indexFile, "utf8"));
          index.directories["/"].entries.push({ name: "device", type: "device", href: "/device" });
          fs.files.set(indexFile, Buffer.from(`${JSON.stringify(index)}\n`));
        }
      },
      writeManifest: (publishRoot, generation, dependencies) =>
        writeReleaseManifest(publishRoot, generation, {
          ...dependencies,
          readFile: fs.readFile,
          readMetadata: fs.readMetadata,
          writeMetadata: fs.writeMetadata,
          now: () => new Date("2026-12-29T00:00:00.000Z"),
        }),
      executeInteractive,
      read: fs.readFile,
      readDir: fs.readDir,
      inspect: async (file) => {
        const info = await fs.inspect(file);
        return options.symbolicDirectory === file ? { ...info, isSymbolicLink: () => true } : info;
      },
      remove: fs.remove,
      log: jest.fn(),
    });
  const input = {
    results: [{ status: "fulfilled", value: { image_failures: [], images: {} } }],
    lanes: [{ id: "lane-1" }],
    next: { runs: [{ results: [] }] },
    publicationValidationFailed: false,
    runId: "run-1",
    dryRun: false,
    env: (name, fallback) => (name === "PUBLISH_ROOT" ? root : fallback),
    hasRequiredImageFailure: () => false,
    log: jest.fn(),
    generateReleaseReport: async ({ outputRoot, runId }) => {
      events.push("report");
      fs.files.set(
        path.join(outputRoot, "metadata/latest-release-report.json"),
        Buffer.from('{"status":"ready"}\n'),
      );
      fs.files.set(
        path.join(outputRoot, "metadata/latest-release-card.png"),
        Buffer.from("latest card"),
      );
      fs.files.set(
        path.join(outputRoot, "metadata/runs", runId, "release-report.json"),
        Buffer.from('{"status":"ready"}\n'),
      );
      fs.files.set(
        path.join(outputRoot, "metadata/runs", runId, "release-card.png"),
        Buffer.from("run card"),
      );
      return { cardUrl: "file:///latest-release-card.png" };
    },
    exists: fs.exists,
    notifyConductor: jest.fn(async () => events.push("notify")),
    finalizePublication: finalize,
  };
  return { input, events, executeInteractive, fs };
};

const cleanup = async (successful) => {
  const run = jest.fn(async () => {});
  await cleanupConductorRun({
    conductorStatus: null,
    statusDirectory: "",
    rm: jest.fn(async () => {}),
    repositoryCommitScript: "/repo/commit-publish-repository.mjs",
    dryRun: false,
    skipPublication: false,
    completedNoOp: false,
    completedSuccessfully: successful,
    run,
    log: jest.fn(),
    notifyFailure: jest.fn(),
    lockDir: "",
  });
  return run;
};

test("signs and verifies all final metadata after the release report is written", async () => {
  process.exitCode = 0;
  const { input, events, executeInteractive, fs } = createCompletion();
  const historicalSignature = path.join(metadata, "runs", "old", "release-manifest.json.asc");
  fs.files.set(historicalSignature, Buffer.from("historical signature"));
  const completion = await completeConductorRun(input);
  if (!completion.successful) throw new Error(JSON.stringify(input.log.mock.calls));
  expect({ successful: completion.successful, logs: input.log.mock.calls }).toMatchObject({
    successful: true,
  });
  const manifest = JSON.parse(
    await fs.readFile(path.join(metadata, "release-manifest.json"), "utf8"),
  );
  const paths = new Set(manifest.artifacts.map(({ path: artifactPath }) => artifactPath));
  for (const name of [
    "catalog.json",
    "packages.json",
    "conductor-state.json",
    "stable.json",
    "latest-release-report.json",
    "latest-release-card.png",
  ])
    expect(paths.has(`/metadata/${name}`)).toBe(true);
  expect(events).toEqual(["report", "index", "sign", "verify-signature", "notify"]);
  expect(await fs.readFile(historicalSignature, "utf8")).toBe("historical signature");
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "success" }),
  );
  expect(executeInteractive).toHaveBeenCalledTimes(2);
  const run = await cleanup(true);
  expect(run).toHaveBeenCalledTimes(1);
  process.exitCode = 0;
});

test.each([
  ["signing failure", { failSigning: true }],
  ["metadata change after signing", { changeAfterSigning: true }],
])("blocks success and repository commit after %s", async (_name, options) => {
  process.exitCode = 0;
  const { input } = createCompletion(options);
  const result = await completeConductorRun(input);
  expect(result).toMatchObject({ successful: false, publicationReady: false });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure" }),
  );
  expect(input.notifyConductor).not.toHaveBeenCalledWith(
    expect.objectContaining({ status: "success" }),
  );
  const run = await cleanup(result.successful);
  expect(run).not.toHaveBeenCalled();
  process.exitCode = 0;
});

registerVerifierCases();

test.each([
  ["unsupported indexed entry types", { unsupportedIndexEntry: true }],
  ["symbolic-link indexed directories", { symbolicDirectory: path.join(root, "metadata/runs") }],
])("rejects %s before reporting success", async (_name, options) => {
  process.exitCode = 0;
  const { input } = createCompletion(options);
  const result = await completeConductorRun(input);
  expect(result).toMatchObject({ successful: false, publicationReady: false });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure" }),
  );
  process.exitCode = 0;
});
