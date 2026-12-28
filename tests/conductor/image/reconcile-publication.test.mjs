import { test, expect, jest } from "@jest/globals";
import reconcileImagePublication from "../../../src/conductor/image/reconcile-publication.mjs";

const digest = `sha256:${"a".repeat(64)}`;
const image = "ghcr.io/eliware/gluster-debian:27.0.0";
const pending = {
  destination: image,
  digest,
  result: {
    image,
    distribution: "debian",
    source_commit: "abc",
    request_id: "1234567890124",
    build: { manifest_digest: digest },
  },
};

const runWithDigest = (observed = digest) =>
  jest.fn(async (_command, args) =>
    args.includes("--config")
      ? { stdout: JSON.stringify({ os: "linux", architecture: "amd64", config: { Labels: {} } }) }
      : { stdout: `${observed} linux/amd64` },
  );

test("reuses a pending image only after the remote digest matches", async () => {
  const run = runWithDigest();
  await expect(
    reconcileImagePublication({
      pending,
      expectedImage: image,
      lane: { sourceCommit: "abc" },
      distribution: "debian",
      authFile: "/auth.json",
      run,
    }),
  ).resolves.toMatchObject({ digest, image });
  expect(run).toHaveBeenCalledWith(
    "skopeo",
    [
      "inspect",
      "--authfile",
      "/auth.json",
      "--format",
      "{{.Digest}} {{.Os}}/{{.Architecture}}",
      `docker://${image}`,
    ],
    { capture: true },
  );
});

test("stops on a missing or conflicting remote publication", async () => {
  await expect(
    reconcileImagePublication({
      pending,
      expectedImage: image,
      lane: { sourceCommit: "abc" },
      distribution: "debian",
      run: runWithDigest(`sha256:${"b".repeat(64)}`),
    }),
  ).rejects.toThrow("conflicts with request 1234567890124");
  await expect(
    reconcileImagePublication({
      pending,
      expectedImage: image,
      lane: { sourceCommit: "abc" },
      distribution: "debian",
      run: async () => {
        throw new Error("registry unavailable");
      },
    }),
  ).rejects.toThrow("remains uncertain for request 1234567890124");
});

test("rejects incomplete or mismatched pending identity before registry access", async () => {
  const reconcile = (value) =>
    reconcileImagePublication({
      pending: value,
      expectedImage: image,
      lane: { sourceCommit: "abc" },
      distribution: "debian",
      run: jest.fn(),
    });
  await expect(reconcile(null)).rejects.toThrow("data is required");
  await expect(reconcile({ ...pending, destination: "other:tag" })).rejects.toThrow(
    "identity is incomplete or mismatched",
  );
  await expect(reconcile({ ...pending, digest: "" })).rejects.toThrow(
    "identity is incomplete or mismatched",
  );
  await expect(reconcile({ ...pending, result: null })).rejects.toThrow(
    "identity is incomplete or mismatched",
  );
  await expect(
    reconcile({ ...pending, result: { ...pending.result, source_commit: "other" } }),
  ).rejects.toThrow("does not match its lane");
});
