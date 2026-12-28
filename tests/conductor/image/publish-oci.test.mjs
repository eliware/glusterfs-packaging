import { expect, jest, test } from "@jest/globals";
import publishOciImage from "../../../src/conductor/image/publish-oci.mjs";

const digest = `sha256:${"a".repeat(64)}`;
const inspected = `${digest} linux/amd64`;
const source = "oci-archive:/tmp/image.tar:latest";
const destination = "ghcr.io/eliware/gluster:27.0.0";
const runSequence = ({
  copyError,
  sourceOutput = inspected,
  destinationOutput = inspected,
  destinationError,
} = {}) => {
  let inspection = 0;
  return jest.fn(async (_command, args) => {
    if (args[0] === "copy") {
      if (copyError) throw copyError;
      return { stdout: "" };
    }
    if (args.includes("--config"))
      return {
        stdout: JSON.stringify({ os: "linux", architecture: "amd64", config: { Labels: {} } }),
      };
    inspection += 1;
    if (inspection === 1) return { stdout: sourceOutput };
    if (destinationError) throw destinationError;
    return { stdout: destinationOutput };
  });
};

test("copies an OCI image and verifies the immutable release digest", async () => {
  const run = runSequence();
  await expect(publishOciImage({ source, destination, authFile: "/auth.json", run })).resolves.toBe(
    digest,
  );
  expect(run).toHaveBeenCalledWith(
    "skopeo",
    ["copy", "--all", "--dest-authfile", "/auth.json", source, `docker://${destination}`],
    { capture: true },
  );
});

test("reconciles a failed copy from the remote digest without retrying", async () => {
  const run = runSequence({ copyError: new Error("connection ended after upload") });
  await expect(publishOciImage({ source, destination, authFile: "/auth.json", run })).resolves.toBe(
    digest,
  );
  expect(run.mock.calls.filter(([, args]) => args[0] === "copy")).toHaveLength(1);
});

test("stops when a failed copy cannot be reconciled or publishes a different digest", async () => {
  const copyError = new Error("copy failed");
  await expect(
    publishOciImage({
      source,
      destination,
      authFile: "/auth.json",
      run: runSequence({ copyError, destinationOutput: `sha256:${"d".repeat(64)} linux/amd64` }),
    }),
  ).rejects.toThrow("publication result is uncertain");
  await expect(
    publishOciImage({
      source,
      destination,
      authFile: "/auth.json",
      run: runSequence({ copyError, destinationError: new Error("unavailable") }),
    }),
  ).rejects.toThrow("could not be reconciled");
  await expect(
    publishOciImage({
      source,
      destination,
      authFile: "/auth.json",
      run: runSequence({ destinationOutput: `sha256:${"e".repeat(64)} linux/amd64` }),
    }),
  ).rejects.toThrow("does not match");
});

test("requires a Skopeo auth file", async () => {
  await expect(
    publishOciImage({ source, destination, authFile: "", run: jest.fn() }),
  ).rejects.toThrow("auth file is required");
});

test("reports a failed remote inspection after a successful copy", async () => {
  await expect(
    publishOciImage({
      source,
      destination,
      authFile: "/auth.json",
      run: runSequence({ destinationError: new Error("registry unavailable") }),
    }),
  ).rejects.toThrow("registry unavailable");
});
