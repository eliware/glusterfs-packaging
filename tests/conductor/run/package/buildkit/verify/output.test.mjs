import { expect, test } from "@jest/globals";
import verifyPackageBuildOutput from "../../../../../../src/conductor/run/package/buildkit/verify/output.mjs";

const metadata = [
  ".candidate-manifest.json",
  ".candidate-ready.json",
  "build.log",
  "build-proof.json",
  "build-proof.json.asc",
  "bundle.json",
  "result.json",
];
const output = { name: "Packages.gz", data: Buffer.from("index"), sha256: "a".repeat(64) };
const createInput = (overrides = {}) => {
  const bundle = {
    schema: 1,
    request_id: "123",
    lane: "debian-stable",
    attempt: 2,
    files: [{ path: output.name, size: output.data.length, sha256: output.sha256 }],
  };
  const files = [
    output,
    ...metadata.map((name) => ({
      name,
      data:
        name === "build-proof.json"
          ? Buffer.from('{"provider":"kubernetes","request_id":"123"}')
          : Buffer.from(name === "build-proof.json.asc" ? "signature" : name),
      sha256: "b".repeat(64),
    })),
  ];
  return {
    files,
    bundle,
    proof: { provider: "kubernetes", request_id: "123" },
    expected: { request_id: "123", lane: "debian-stable", attempt: 2 },
    ...overrides,
  };
};

test("accepts an exact direct package output and manifest", () => {
  expect(verifyPackageBuildOutput(createInput())).toEqual({ fileCount: 1 });
});

test("rejects missing files, unsupported schema, and mismatched identity", () => {
  expect(() => verifyPackageBuildOutput(createInput({ files: null }))).toThrow("no file list");
  expect(() => verifyPackageBuildOutput(createInput({ bundle: { schema: 2, files: [] } }))).toThrow(
    "schema is unsupported",
  );
  for (const name of ["request_id", "lane", "attempt"])
    expect(() =>
      verifyPackageBuildOutput(
        createInput({ bundle: { ...createInput().bundle, [name]: "wrong" } }),
      ),
    ).toThrow(`manifest ${name} does not match`);
});

test("rejects duplicate paths in the inspected candidate", () => {
  const input = createInput();
  input.files.push({ ...input.files[0] });
  expect(() => verifyPackageBuildOutput(input)).toThrow("contains duplicate paths");
});

test("rejects unsafe, duplicate, missing, or mismatched manifest entries", () => {
  for (const path of ["../unsafe", "/absolute", "bad\\path", ""])
    expect(() =>
      verifyPackageBuildOutput(
        createInput({ bundle: { ...createInput().bundle, files: [{ ...output, path }] } }),
      ),
    ).toThrow("unsafe or duplicate path");
  const duplicate = createInput();
  duplicate.bundle.files.push({ ...duplicate.bundle.files[0] });
  expect(() => verifyPackageBuildOutput(duplicate)).toThrow("unsafe or duplicate path");
  const missing = createInput();
  missing.bundle.files[0].path = "missing.deb";
  expect(() => verifyPackageBuildOutput(missing)).toThrow("file does not match");
  const sizeMismatch = createInput();
  sizeMismatch.bundle.files[0].size += 1;
  expect(() => verifyPackageBuildOutput(sizeMismatch)).toThrow("file does not match");
  const digestMismatch = createInput();
  digestMismatch.bundle.files[0].sha256 = "c".repeat(64);
  expect(() => verifyPackageBuildOutput(digestMismatch)).toThrow("file does not match");
});

test("rejects unlisted package files and missing candidate metadata", () => {
  const extra = createInput();
  extra.files.push({ name: "extra.rpm", data: Buffer.from("extra"), sha256: "c".repeat(64) });
  expect(() => verifyPackageBuildOutput(extra)).toThrow("contains unlisted files");
  const noMetadata = createInput({
    files: createInput().files.filter(({ name }) => name !== "bundle.json"),
  });
  expect(() => verifyPackageBuildOutput(noMetadata)).toThrow("metadata is missing: bundle.json");
});

test("rejects a changed proof or empty signature", () => {
  expect(() =>
    verifyPackageBuildOutput(createInput({ proof: { provider: "kubernetes" } })),
  ).toThrow("proof does not match");
  const input = createInput();
  input.files.find(({ name }) => name === "build-proof.json.asc").data = Buffer.alloc(0);
  expect(() => verifyPackageBuildOutput(input)).toThrow("signature is empty");
});
