import { expect, test } from "@jest/globals";
import check from "../../../src/conductor/select-lane-image-jobs/failed-request.mjs";
const saved = {
  request_id: "123",
  attempt: 1,
  run_id: "456",
  lane: "debian-rolling",
  distribution: "debian",
  input_hash: "a".repeat(64),
};
const input = {
  imageCheckpoint: {
    status: "failed",
    distribution: "debian",
    provenance: "/metadata/runs/456/debian-rolling/debian/failure/provenance.json",
  },
  lane: { id: saved.lane },
  distribution: "debian",
  env: () => "/workspace",
  exists: async (file) => file.endsWith(".request.json"),
  readFile: async () => JSON.stringify(saved),
};
test("permits a new run after an isolated context failure", async () => {
  await check(input);
  await check({ ...input, imageCheckpoint: null });
  await check({ ...input, imageCheckpoint: { status: "failed" } });
  await check({ ...input, exists: async () => false });
});
test("blocks stale requests and possible publication", async () => {
  for (const change of [
    { attempt: 0 },
    { run_id: "999" },
    { request_id: "bad" },
    { input_hash: "" },
    { lane: "other" },
    { distribution: "ubuntu" },
  ])
    await expect(
      check({ ...input, readFile: async () => JSON.stringify({ ...saved, ...change }) }),
    ).rejects.toThrow("recovery");
  for (const suffix of ["image-debian.json", "123-1.oci.tar", "proofs/123/1"])
    await expect(
      check({
        ...input,
        exists: async (file) => file.endsWith(suffix) || file.endsWith(".request.json"),
      }),
    ).rejects.toThrow("recovery");
  await expect(check({ ...input, distribution: "ubuntu" })).rejects.toThrow("recovery");
});
