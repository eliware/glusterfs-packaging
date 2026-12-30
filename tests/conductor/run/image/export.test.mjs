import { expect, jest, test } from "@jest/globals";
import exportOciImage from "../../../../src/conductor/run/image/export.mjs";

const setup = (overrides = {}) => {
  const worker = {
    id: "builder",
    signal: new AbortController().signal,
    verify: jest.fn(async () => {}),
    release: jest.fn(async () => {}),
    exclude: jest.fn(async () => {}),
    abandon: jest.fn(async () => {}),
  };
  return {
    lane: { id: "debian-stable" },
    requestId: "1234567890124",
    signal: new AbortController().signal,
    reserveBuildWorker: jest.fn(async () => worker),
    runBuildctl: jest.fn(async () => {}),
    context: {
      context: "/work/context",
      dockerfile: "/work/context/Dockerfile",
      namedContexts: [],
    },
    output: "/work/image.oci.tar",
    source: "oci-archive:/work/image.oci.tar",
    buildArgs: ["VERSION=1"],
    logFile: "/work/build.log",
    expectedLabels: { revision: "abc" },
    run: jest.fn(async (_command, args) => ({
      stdout: args.includes("--config")
        ? JSON.stringify({
            os: "linux",
            architecture: "amd64",
            config: { Labels: { revision: "abc" } },
          })
        : `sha256:${"a".repeat(64)} linux/amd64`,
    })),
    rm: jest.fn(async () => {}),
    worker,
    ...overrides,
  };
};

test("exports and verifies the OCI image before releasing its worker", async () => {
  const input = setup();
  await expect(exportOciImage(input)).resolves.toMatchObject({
    image: { digest: `sha256:${"a".repeat(64)}`, platform: "linux/amd64" },
  });
  expect(input.worker.verify).toHaveBeenCalledTimes(1);
  expect(input.worker.release).toHaveBeenCalledTimes(1);
  expect(input.worker.abandon).not.toHaveBeenCalled();
  expect(input.rm).toHaveBeenCalledWith("/work/context", { recursive: true, force: true });
});

test("excludes a worker after an interrupted export and preserves its incomplete output", async () => {
  const input = setup({
    runBuildctl: async () => {
      throw new Error("export failed");
    },
  });
  await expect(exportOciImage(input)).rejects.toThrow("export failed");
  expect(input.rm).not.toHaveBeenCalledWith(input.output, { force: true });
  expect(input.worker.exclude).toHaveBeenCalledWith(
    "request 1234567890124, lane debian-stable: BuildKit export termination is uncertain",
  );
  expect(input.worker.release).not.toHaveBeenCalled();
});

test("releases a worker when the BuildKit client confirms termination", async () => {
  const error = Object.assign(new Error("worker Lease lost after export"), {
    remoteBuildMayBeRunning: false,
  });
  const input = setup({ runBuildctl: async () => Promise.reject(error) });
  await expect(exportOciImage(input)).rejects.toThrow("worker Lease lost after export");
  expect(input.worker.release).toHaveBeenCalledTimes(1);
  expect(input.worker.exclude).not.toHaveBeenCalled();
});

test("removes the context when worker reservation fails", async () => {
  const input = setup({
    reserveBuildWorker: async () => {
      throw new Error("busy");
    },
  });
  await expect(exportOciImage(input)).rejects.toThrow("busy");
  expect(input.rm).toHaveBeenCalledWith("/work/context", { recursive: true, force: true });
});

test("marks a rejected worker verification as lost authority", async () => {
  const input = setup();
  input.worker.verify.mockRejectedValue(new Error("expired"));
  await expect(exportOciImage(input)).rejects.toMatchObject({ workerAuthorityLost: true });
  expect(input.worker.release).toHaveBeenCalled();
});
test("rejects an export interrupted by worker cancellation", async () => {
  const input = setup();
  input.worker.signal = AbortSignal.abort();
  input.runBuildctl.mockRejectedValue(new Error("cancelled"));
  await expect(exportOciImage(input)).rejects.toMatchObject({ workerAuthorityLost: true });
});
