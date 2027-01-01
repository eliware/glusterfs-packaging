import { expect, jest, test } from "@jest/globals";
import signBuildProof from "../../src/sign/build-proof.mjs";

const createInput = (overrides = {}) => ({
  candidateDir: "/tmp/candidate",
  proof: { provider: "kubernetes", request_id: "123" },
  format: "rpm",
  env: jest.fn(
    (name, fallback) =>
      ({ RPM_SIGNING_KEY: "rpm-key", PROVENANCE_PASSPHRASE_FILE: "/run/key-pass" })[name] ??
      fallback,
  ),
  run: jest.fn(async () => {}),
  writeFile: jest.fn(async () => {}),
  ...overrides,
});

test("writes and signs the proof with the configured key", async () => {
  const input = createInput();
  const result = await signBuildProof(input);
  expect(result).toEqual({
    proofPath: "/tmp/candidate/build-proof.json",
    signaturePath: "/tmp/candidate/build-proof.json.asc",
  });
  expect(input.run).toHaveBeenCalledWith(
    "gpg",
    expect.arrayContaining(["--local-user", "rpm-key", "--detach-sign"]),
    { sensitive: true },
  );
});

test("requires a key and a Kubernetes proof", async () => {
  await expect(signBuildProof(createInput({ proof: {} }))).rejects.toThrow("Kubernetes proof");
  await expect(signBuildProof(createInput({ env: (_name, fallback) => fallback }))).rejects.toThrow(
    "signing key is required",
  );
});

test("uses the RPM signing key when no provenance key is set", async () => {
  const input = createInput({
    format: "rpm",
    env: jest.fn((name, fallback) => (name === "RPM_SIGNING_KEY" ? "rpm-key" : fallback)),
  });
  await signBuildProof(input);
  expect(input.run).toHaveBeenCalledWith(
    "gpg",
    expect.arrayContaining(["--local-user", "rpm-key"]),
    { sensitive: true },
  );
});
