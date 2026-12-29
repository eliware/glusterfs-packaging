import { expect, jest, test } from "@jest/globals";
import runBuildctl from "../../../src/conductor/workers/buildctl.mjs";

const createWorker = (overrides = {}) => ({
  id: "buildkit-a",
  endpoint: "tcp://buildkit-a.example.org:1234",
  serverName: "buildkit-a.example.org",
  caFile: "/run/secrets/buildkit/ca.pem",
  certFile: "/run/secrets/buildkit/client.pem",
  keyFile: "/run/secrets/buildkit/client-key.pem",
  verify: jest.fn(async () => {}),
  ...overrides,
});

test("runs a mutual TLS BuildKit export and verifies ownership around the build", async () => {
  const worker = createWorker();
  const run = jest.fn(async () => {});
  const controller = new AbortController();
  await runBuildctl({
    worker,
    context: "/work/context",
    dockerfile: "/work/context/containers/build.Dockerfile",
    output: "/work/output",
    buildArgs: ["PACKAGE_FORMAT=rpm", "SOURCE_COMMIT=abc123"],
    logFile: "/work/build.log",
    run,
    signal: controller.signal,
  });
  expect(worker.verify).toHaveBeenCalledTimes(2);
  expect(run).toHaveBeenCalledWith(
    "buildctl",
    [
      "--addr",
      "tcp://buildkit-a.example.org:1234",
      "--tlscacert",
      "/run/secrets/buildkit/ca.pem",
      "--tlscert",
      "/run/secrets/buildkit/client.pem",
      "--tlskey",
      "/run/secrets/buildkit/client-key.pem",
      "--tlsservername",
      "buildkit-a.example.org",
      "build",
      "--frontend",
      "dockerfile.v0",
      "--local",
      "context=/work/context",
      "--local",
      "dockerfile=/work/context/containers",
      "--opt",
      "filename=build.Dockerfile",
      "--opt",
      "platform=linux/amd64",
      "--opt",
      "build-arg:PACKAGE_FORMAT=rpm",
      "--opt",
      "build-arg:SOURCE_COMMIT=abc123",
      "--output",
      "type=local,dest=/work/output",
    ],
    {
      stream: true,
      silent: true,
      captureStream: false,
      signal: controller.signal,
      logFile: "/work/build.log",
    },
  );
});

test("exports an OCI image with isolated named local contexts", async () => {
  const run = jest.fn(async () => {});
  await runBuildctl({
    worker: createWorker(),
    context: "/work/image-context",
    dockerfile: "/work/image-context/Containerfile",
    output: "/work/image.oci.tar",
    outputType: "oci",
    namedContexts: [
      { name: "package-repository", path: "/repo/package" },
      { name: "repository-key", path: "/repo/keys" },
    ],
    buildArgs: ["BASE_IMAGE=debian:12"],
    run,
  });
  const args = run.mock.calls[0][1];
  expect(args).toEqual(
    expect.arrayContaining([
      "--local",
      "package-repository=/repo/package",
      "--opt",
      "context:package-repository=local:package-repository",
      "--local",
      "repository-key=/repo/keys",
      "--opt",
      "context:repository-key=local:repository-key",
      "type=oci,dest=/work/image.oci.tar",
    ]),
  );
});

test("rejects incomplete worker identity, paths, arguments, and runner", async () => {
  const input = {
    worker: createWorker(),
    context: "/work/context",
    dockerfile: "/work/build.Dockerfile",
    output: "/work/output",
    buildArgs: [],
    run: jest.fn(),
  };
  await expect(runBuildctl({ ...input, worker: null })).rejects.toThrow(
    "worker identity is incomplete",
  );
  await expect(runBuildctl({ ...input, context: "relative" })).rejects.toThrow(
    "context path must be an absolute path",
  );
  await expect(runBuildctl({ ...input, dockerfile: "relative" })).rejects.toThrow(
    "Dockerfile path must be an absolute path",
  );
  await expect(runBuildctl({ ...input, output: "relative" })).rejects.toThrow(
    "output path must be an absolute path",
  );
  await expect(runBuildctl({ ...input, buildArgs: [1] })).rejects.toThrow(
    "build arguments must be strings",
  );
  await expect(runBuildctl({ ...input, outputType: "image" })).rejects.toThrow("output type");
  await expect(runBuildctl({ ...input, namedContexts: null })).rejects.toThrow("named contexts");
  await expect(runBuildctl({ ...input, namedContexts: [null] })).rejects.toThrow("named contexts");
  await expect(
    runBuildctl({ ...input, namedContexts: [{ name: "bad name", path: "/work/repo" }] }),
  ).rejects.toThrow("named contexts");
  await expect(runBuildctl({ ...input, namedContexts: [{ path: "/work/repo" }] })).rejects.toThrow(
    "named contexts",
  );
  await expect(
    runBuildctl({ ...input, namedContexts: [{ name: "package-repository", path: "relative" }] }),
  ).rejects.toThrow("named contexts");
  await expect(
    runBuildctl({
      ...input,
      namedContexts: [
        { name: "package-repository", path: "/work/repo" },
        { name: "package-repository", path: "/work/other" },
      ],
    }),
  ).rejects.toThrow("names must be unique");
  await expect(runBuildctl({ ...input, run: undefined })).rejects.toThrow(
    "command runner is required",
  );
  await expect(
    runBuildctl({ ...input, worker: createWorker({ keyFile: "relative" }) }),
  ).rejects.toThrow("client key path must be an absolute path");
});

test("stops before BuildKit when the caller is already cancelled", async () => {
  const reason = new Error("conductor Lease lost");
  const controller = new AbortController();
  controller.abort(reason);
  const worker = createWorker();
  const run = jest.fn();
  await expect(
    runBuildctl({
      worker,
      context: "/work/context",
      dockerfile: "/work/build.Dockerfile",
      output: "/work/output",
      buildArgs: [],
      run,
      signal: controller.signal,
    }),
  ).rejects.toBe(reason);
  expect(worker.verify).not.toHaveBeenCalled();
  expect(run).not.toHaveBeenCalled();

  await expect(
    runBuildctl({
      worker: createWorker(),
      context: "/work/context",
      dockerfile: "/work/build.Dockerfile",
      output: "/work/output",
      buildArgs: [],
      run: jest.fn(),
      signal: { aborted: true, reason: null },
    }),
  ).rejects.toThrow("BuildKit build was cancelled");
});

test("stops when ownership verification fails before or after BuildKit", async () => {
  const beforeBuild = createWorker();
  beforeBuild.verify.mockRejectedValueOnce(new Error("worker Lease lost"));
  const run = jest.fn();
  const input = {
    worker: beforeBuild,
    context: "/work/context",
    dockerfile: "/work/build.Dockerfile",
    output: "/work/output",
    buildArgs: [],
    run,
  };
  await expect(runBuildctl(input)).rejects.toThrow("worker Lease lost");
  expect(run).not.toHaveBeenCalled();

  const afterBuild = createWorker();
  afterBuild.verify.mockResolvedValueOnce().mockRejectedValueOnce(new Error("Lease expired"));
  await expect(runBuildctl({ ...input, worker: afterBuild })).rejects.toThrow("Lease expired");
  expect(run).toHaveBeenCalledTimes(1);
});

test("marks a disconnected BuildKit client as an uncertain remote build", async () => {
  const error = new Error("connection ended");
  await expect(
    runBuildctl({
      worker: createWorker(),
      context: "/work/context",
      dockerfile: "/work/build.Dockerfile",
      output: "/work/output",
      buildArgs: [],
      run: jest.fn(async () => {
        throw error;
      }),
    }),
  ).rejects.toMatchObject({ remoteBuildMayBeRunning: true });
});
