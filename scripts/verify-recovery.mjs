import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import { tmpdir } from "node:os";
import run from "../src/lib/run.mjs";
import launch from "../src/conductor/run/local-image-build.mjs";
import runBuildctl from "../src/conductor/workers/buildctl.mjs";
import expectedImageLabels from "../src/conductor/image/expected-labels.mjs";
import inspect from "../src/conductor/image/inspect-oci.mjs";
import publish from "../src/conductor/image/publish-oci.mjs";
import stage from "../src/conductor/kubernetes/stage-image.mjs";

const lane = {
  id: "debian-rolling",
  format: "deb",
  sourceCommit: "a".repeat(40),
  sourceRef: "devel",
  version: "1",
};
const distribution = "debian";
const digest = "sha256:" + "b".repeat(64);
const fields = {
  base_image: "scratch",
  base_image_digest: digest,
  source_ref: lane.sourceRef,
  source_commit: lane.sourceCommit,
  version: lane.version,
  packaging_commit: "c".repeat(40),
  deb_repo_url: "https://example.invalid",
  image_tag: "example.invalid/image:1",
};
const labels = expectedImageLabels({
  lane,
  distribution,
  fields: { ...fields, package_candidate: "saved", package_provenance: "proof" },
});
const root = await fs.mkdtemp(tmpdir() + "/recovery-");
const exists = (file) =>
  fs.access(file).then(
    () => true,
    () => false,
  );
const read = async (file) => JSON.parse(await fs.readFile(file, "utf8"));
try {
  if (process.argv[2] !== "--inside") {
    const image = process.argv[2];
    assert(image, "Specify a local conductor image");
    await fs.chmod(root, 0o755);
    const file = root + "/image.tar";
    await fs.writeFile(root + "/sample", "sample");
    await fs.writeFile(
      root + "/Dockerfile",
      [
        "FROM scratch",
        "COPY sample /sample",
        ...Object.entries(labels).map(([k, v]) => "LABEL " + k + "=" + v),
      ].join("\n") + "\n",
    );
    await run("docker", [
      "buildx",
      "build",
      "--builder",
      "default",
      "--platform",
      "linux/amd64",
      "--provenance=false",
      "--output",
      "type=oci,dest=" + file,
      root,
    ]);
    await run("tar", ["xf", file, "-C", root]);
    const index = await read(root + "/index.json");
    assert.equal(index.manifests.length, 1);
    assert.equal(index.manifests[0].annotations?.["org.opencontainers.image.ref.name"], undefined);
    index.manifests.push(index.manifests[0]);
    await fs.writeFile(root + "/index.json", JSON.stringify(index));
    await run("tar", ["cf", root + "/multi.tar", "-C", root, "index.json", "oci-layout", "blobs"]);
    for (const name of ["image", "multi"]) await fs.chmod(root + "/" + name + ".tar", 0o644);
    await run("docker", [
      "run",
      "--rm",
      "--pull=never",
      "--network",
      "none",
      "-v",
      root + ":/fixtures:ro",
      "-v",
      import.meta.dirname + ":/app/scripts:ro",
      "--entrypoint",
      "node",
      image,
      "scripts/verify-recovery.mjs",
      "--inside",
    ]);
  } else {
    await run("skopeo", ["--version"]);
    await run(process.execPath, ["scripts/verify-contexts.mjs"]);
    const expected = (await read("/fixtures/index.json")).manifests[0].digest;
    await assert.rejects(
      inspect({ image: "oci-archive:/fixtures/multi.tar", run }),
      /more than one image/,
    );
    await fs.writeFile(
      root + "/checkpoint.json",
      JSON.stringify({ package_candidate: "saved", package_provenance: "proof" }),
    );
    for (const mode of ["blocked", "full", "fresh"]) {
      const workspaceRoot = root + "/" + mode;
      const dir = workspaceRoot + "/123/" + lane.id;
      const log = dir + "/logs/image-debian.log";
      const output = dir + "/image/exports/456-1.oci.tar";
      if (mode !== "fresh") {
        await fs.mkdir(dir + "/logs", { recursive: true });
        if (mode === "blocked") await fs.mkdir(log);
        else await fs.symlink("/dev/full", log);
      }
      const events = [];
      const worker = {
        id: "local",
        endpoint: "unused",
        serverName: "unused",
        keyFile: "/unused",
        certFile: "/unused",
        caFile: "/unused",
        builderDigest: digest,
        verify: async () => {},
        release: () => events.push("release"),
        exclude: () => events.push("exclude"),
      };
      const options = {
        ...fs,
        exists,
        workspaceRoot,
        runId: "123",
        repoRoot: "/app",
        lane,
        distribution,
        fields: { ...fields, ...(await read(root + "/checkpoint.json")) },
        image: fields.image_tag,
        baseKey: "deb",
        baseImages: { deb: "scratch" },
        baseImageDigests: { deb: digest },
        smokeIdentity: { requestId: "456", attempt: 1 },
        createRequestId: () => "456",
        localStatus: () => ({ update: async () => {} }),
        log: () => {},
        env: (k, v) => (k === "KUBERNETES_SERVICE_HOST" ? "local" : v),
        withLocalStageLock: (_, task) => task(),
        reserveBuildWorker: async () => worker,
        runBuildctl,
        openFile: createReadStream,
        createImageBuildContext: async ({ contextRoot }) => {
          await fs.mkdir(contextRoot, { recursive: true });
          return { context: contextRoot, dockerfile: contextRoot + "/Dockerfile" };
        },
        run: async (cmd, args, opts) => {
          if (cmd !== "buildctl") return run(cmd, args, opts);
          assert(args.includes("type=oci,dest=" + output));
          return run(
            process.execPath,
            [
              "-e",
              "require('fs').copyFileSync('/fixtures/image.tar',process.argv[1]);console.log('exported')",
              output,
            ],
            opts,
          );
        },
        signBuildProof: async ({ proof }) => {
          assert.equal(proof.manifest_digest, expected);
          throw new Error("verified export");
        },
      };
      await assert.rejects(
        launch(options),
        mode === "fresh" ? /verified export/ : { code: mode === "blocked" ? "EISDIR" : "ENOSPC" },
      );
      if (mode === "full") await assert.rejects(launch(options), /needs recovery/);
      assert.deepEqual(events, [mode === "full" ? "exclude" : "release"]);
      assert.equal(await exists(output), mode !== "blocked");
      assert(!(await exists(dir + "/image/contexts/456/1")));
      console.log("Verified log handling", mode);
      if (mode !== "fresh") continue;
      assert.match(await fs.readFile(log, "utf8"), /exported/);
      const source = "oci-archive:" + output;
      for (const target of ["private", "public"]) {
        const local = "dir:" + root + "/" + target;
        const execute = (cmd, args, opts) => {
          if (args[0] === "copy") assert.equal(args.at(-2), source);
          return run(
            cmd,
            args.map((arg) => (arg.startsWith("docker://") ? local : arg)),
            opts,
          );
        };
        const authFile = root + "/auth.json";
        await fs.writeFile(authFile, "{}");
        if (target === "private") {
          const result = await stage(
            {
              image: source,
              requestId: "456",
              expectedLabels: labels,
              environment: {
                CONDUCTOR_SMOKE_REGISTRY_REPOSITORY: "ghcr.io/eliware/example",
                CONDUCTOR_GHCR_AUTH_FILE: authFile,
              },
            },
            execute,
            async () => {},
          );
          assert(result.reference.endsWith("@" + expected));
        } else
          assert.equal(
            await publish({
              source,
              destination: fields.image_tag,
              authFile,
              expectedLabels: labels,
              run: execute,
            }),
            expected,
          );
        console.log("Verified local copy", target, expected);
      }
    }
  }
} finally {
  await fs.rm(root, { recursive: true, force: true });
}
