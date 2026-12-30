import { expect, test } from "@jest/globals";
import workerIdentity from "../../../src/conductor/workers/identity.mjs";
test("rejects aliases for an endpoint even with a new Lease", () => {
  const keys = { ids: new Set(), endpoints: new Map(), leases: new Map() };
  const worker = {
    id: "a",
    endpoint: "tcp://BUILD.EXAMPLE.:1234",
    namespace: "ns",
    leaseName: "one",
    serverName: "build.example",
    builderDigest: "sha256:" + "b".repeat(64),
  };
  expect(workerIdentity(worker, 0, keys).endpoint).toBe("tcp://build.example:1234");
  expect(() =>
    workerIdentity(
      { ...worker, id: "b", leaseName: "two", endpoint: "tcp://build.example:1234" },
      1,
      keys,
    ),
  ).toThrow("shares an endpoint");
});
