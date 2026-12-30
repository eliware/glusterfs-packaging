import { expect, jest, test } from "@jest/globals";
import runBuildKitImage from "../../../../src/conductor/run/image/buildkit.mjs";
import expectedImageLabels from "../../../../src/conductor/image/expected-labels.mjs";

import { createInput, digest, lane, fields } from "../../../../test-fixtures/buildkit-image.mjs";
test("builds an isolated OCI image, runs Smoke-3, and publishes by verified digest", async () => {
  const input = createInput();
  const result = await runBuildKitImage(input);
  expect(input.runBuildctl).toHaveBeenCalledWith(
    expect.objectContaining({
      output: "/workspace/1234567890123/debian-stable/image/exports/1234567890124-1.oci.tar",
      outputType: "oci",
      namedContexts: expect.arrayContaining([
        { name: "package-repository", path: "/published/deb" },
      ]),
    }),
  );
  expect(input.worker.release).toHaveBeenCalledTimes(1);
  expect(input.worker.abandon).not.toHaveBeenCalled();
  expect(input.signBuildProof).toHaveBeenCalledWith(
    expect.objectContaining({
      candidateDir: "/workspace/1234567890123/debian-stable/image/proofs/1234567890124/1",
      proof: expect.objectContaining({
        provider: "buildkit",
        request_id: "1234567890124",
        attempt: 1,
        manifest_digest: digest,
      }),
    }),
  );
  expect(input.verifyBuildProof).toHaveBeenCalledTimes(1);
  expect(input.run).toHaveBeenCalledWith(
    "node",
    ["/repo/bin/container-smoke-deb.mjs"],
    expect.objectContaining({
      env: expect.objectContaining({
        CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
        CONDUCTOR_SMOKE_ATTEMPT: "1",
        CONDUCTOR_SMOKE_DISTRIBUTION: "debian",
        IMAGE_DISTRIBUTION: "debian",
        IMAGE:
          "oci-archive:/workspace/1234567890123/debian-stable/image/exports/1234567890124-1.oci.tar",
      }),
    }),
  );
  expect(input.writeFile).toHaveBeenCalledWith(
    input.imageResultFile,
    expect.stringContaining('"build": {'),
  );
  expect(result).toMatchObject({ requestId: "1234567890124", sourceDigest: digest });
});

test("keeps dry publication local and selects the RPM smoke script", async () => {
  const input = createInput({
    lane: { ...lane, format: "rpm" },
    distribution: "oracle",
    skipPublication: true,
  });
  await runBuildKitImage(input);
  expect(input.run).toHaveBeenCalledWith(
    "node",
    ["/repo/bin/container-smoke.mjs"],
    expect.any(Object),
  );
  expect(
    input.run.mock.calls.some(([command, args]) => command === "skopeo" && args[0] === "copy"),
  ).toBe(false);
  expect(input.writeFile.mock.calls.find(([file]) => file === input.imageResultFile)[1]).toContain(
    `"digest": "${digest}"`,
  );
});

test("reuses the request ID and increments the attempt after an image build retry", async () => {
  const input = createInput({ exists: async (file) => input.files.has(file) });
  await runBuildKitImage(input);
  input.runBuildctl.mockClear();
  input.signBuildProof.mockClear();
  input.run.mockClear();
  await runBuildKitImage(input);
  expect(input.signBuildProof).toHaveBeenCalledWith(
    expect.objectContaining({
      proof: expect.objectContaining({ request_id: "1234567890124", attempt: 2 }),
      candidateDir: "/workspace/1234567890123/debian-stable/image/proofs/1234567890124/2",
    }),
  );
  expect(input.run.mock.calls.find(([command]) => command === "node")[2].env).toMatchObject({
    CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
    CONDUCTOR_SMOKE_ATTEMPT: "2",
  });
});

test("rejects invalid request, stale output, and failed BuildKit export", async () => {
  await expect(runBuildKitImage(createInput({ createRequestId: () => "uuid" }))).rejects.toThrow(
    "request ID must be decimal",
  );
  await expect(runBuildKitImage(createInput({ createRequestId: () => undefined }))).rejects.toThrow(
    "request ID must be decimal",
  );
  const stale = createInput({
    exists: async (file) => file.endsWith("1234567890124-1.oci.tar"),
  });
  await expect(runBuildKitImage(stale)).rejects.toThrow("needs recovery");
  const staleProof = createInput({ exists: async (file) => file.includes("image/proofs") });
  await expect(runBuildKitImage(staleProof)).rejects.toThrow("image proof needs recovery");
  const failed = createInput({
    runBuildctl: async () => {
      throw new Error("BuildKit failed");
    },
  });
  await expect(runBuildKitImage(failed)).rejects.toThrow("BuildKit failed");
  expect(failed.worker.exclude).toHaveBeenCalledWith(
    `request 1234567890124, lane ${lane.id}: BuildKit export termination is uncertain`,
  );
  expect(failed.worker.release).not.toHaveBeenCalled();
  expect(failed.rm).not.toHaveBeenCalledWith(
    "/workspace/1234567890123/debian-stable/image/exports/1234567890124-1.oci.tar",
    { force: true },
  );
});

test("rejects bad image metadata, missing smoke output, and publication errors", async () => {
  const badDigest = createInput({
    run: jest.fn(async () => ({ stdout: "bad digest linux/amd64" })),
  });
  await expect(runBuildKitImage(badDigest)).rejects.toThrow("invalid SHA256 digest");
  expect(badDigest.worker.release).toHaveBeenCalled();
  const missingValidation = createInput({
    run: jest.fn(async (command, args) =>
      command === "node"
        ? { stdout: "smoke passed" }
        : args.includes("--config")
          ? {
              stdout: JSON.stringify({
                os: "linux",
                architecture: "amd64",
                config: { Labels: expectedImageLabels({ lane, distribution: "debian", fields }) },
              }),
            }
          : { stdout: `sha256:${"a".repeat(64)} linux/amd64` },
    ),
    readFile: async () => "not json",
  });
  await expect(runBuildKitImage(missingValidation)).rejects.toThrow("JSON");
  const noAuth = createInput({ smokeEnvironment: {} });
  await expect(runBuildKitImage(noAuth)).rejects.toThrow("auth file is required");
});

test.each(["fresh", "blocked", "full"])(
  "runs the recovered launcher with a %s log",
  async (mode) => {
    const { default: launch } = await import("../../../../src/conductor/run/local-image-build.mjs");
    const { default: runBuildctl } = await import("../../../../src/conductor/workers/buildctl.mjs");
    const input = createInput();
    const { worker, run } = input;
    Object.assign(worker, {
      endpoint: "tcp://unused",
      serverName: "unused",
      caFile: "/ca",
      certFile: "/cert",
      keyFile: "/key",
    });
    const dir = input.workspaceRoot + "/" + input.runId + "/" + lane.id;
    const log = dir + "/logs/image-debian.log";
    const output = dir + "/image/exports/1234567890124-1.oci.tar";
    const update = jest.fn();
    const options = {
      ...input,
      skipPublication: true,
      image: fields.image_tag,
      baseKey: "deb",
      baseImages: { deb: fields.base_image },
      baseImageDigests: { deb: digest },
      smokeIdentity: { requestId: "1234567890124", attempt: 1 },
      localStatus: () => ({ update }),
      withLocalStageLock: (_, task) => task(),
      env: (key, value) => (key === "KUBERNETES_SERVICE_HOST" ? "local" : value),
      log: jest.fn(),
      runBuildctl,
      run: async (command, args, opts) => {
        if (command !== "buildctl") return run(command, args, opts);
        expect(input.mkdir).toHaveBeenCalledWith(dir + "/logs", { recursive: true });
        expect(opts.logFile).toBe(log);
        expect(args).toContain("type=oci,dest=" + output);
        if (mode !== "fresh")
          throw Object.assign(new Error("write failed"), { logOpenFailed: mode === "blocked" });
      },
    };
    if (mode === "fresh") {
      await launch(options);
      expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ state: "success" }));
    } else {
      await expect(launch(options)).rejects.toMatchObject({ image_build_log: log });
      expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ state: "failure" }));
    }
    expect(worker.release).toHaveBeenCalledTimes(mode === "full" ? 0 : 1);
    expect(worker.exclude).toHaveBeenCalledTimes(mode === "full" ? 1 : 0);
    expect(input.rm).toHaveBeenCalledWith(dir + "/image/contexts/1234567890124/1", {
      force: true,
      recursive: true,
    });
  },
);
