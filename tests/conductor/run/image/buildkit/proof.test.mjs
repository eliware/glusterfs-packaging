import { expect, jest, test } from "@jest/globals";
import { Readable } from "node:stream";
import createSignedImageBuildProof from "../../../../../src/conductor/run/image/buildkit/proof.mjs";

test("signs and verifies a proof with the exact attempt and digest", async () => {
  const signBuildProof = jest.fn(async ({ proof, env }) => {
    expect(env("PROOF_KEY")).toBe("/key");
    expect(env("MISSING", "fallback")).toBe("fallback");
    expect(env("MISSING")).toBe("");
    return { proofPath: "/proof.json", signaturePath: "/proof.asc", proof };
  });
  const verifyBuildProof = jest.fn();
  const result = await createSignedImageBuildProof({
    requestId: "1234567890123",
    attempt: 2,
    lane: { id: "debian-stable", format: "deb", sourceCommit: "a".repeat(40) },
    distribution: "debian",
    fields: { package_candidate: "candidate" },
    worker: { builderDigest: `sha256:${"b".repeat(64)}` },
    buildArgs: ["VERSION=27.0.0"],
    output: "/image.oci.tar",
    logFile: "/image.log",
    digest: `sha256:${"c".repeat(64)}`,
    proofDirectory: "/proof",
    environment: { PROOF_KEY: "/key" },
    readFile: jest.fn(async () => "log"),
    writeFile: jest.fn(),
    openFile: jest.fn(() => Readable.from([Buffer.from("image bytes")])),
    run: jest.fn(),
    signBuildProof,
    verifyBuildProof,
  });
  expect(result.proof).toMatchObject({ request_id: "1234567890123", attempt: 2 });
  expect(signBuildProof).toHaveBeenCalledWith(expect.objectContaining({ candidateDir: "/proof" }));
  expect(verifyBuildProof).toHaveBeenCalledWith({
    candidateDir: "/proof",
    run: expect.any(Function),
  });
});
