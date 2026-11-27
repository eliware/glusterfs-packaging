import { test, expect, jest } from "@jest/globals";
import createCatalogRecord from "../../../src/write/catalog/record.mjs";

const setup = (overrides = {}) => {
  const args = new Map([
    ["package-provenance", "/package.json"],
    ["validation-file", "package.json"],
    ["distribution", "debian"],
    ["suite", "bookworm"],
    ...(overrides.entries || []),
  ]);
  const settings = {
    channel: "stable",
    candidate: "candidate-1",
    packageOnly: true,
    imageReference: "",
    imageDigest: "",
    ...overrides.settings,
  };
  return {
    args,
    settings,
    read: jest.fn(async () =>
      JSON.stringify({
        repository_integrity: { status: "passed" },
        provenance_verification: { status: "verified" },
      }),
    ),
    required: (name) => ({ version: "15.2.0", built: "2026-11-27" })[name],
    validate: jest.fn(),
  };
};

test("builds package metadata and includes validated repository details", async () => {
  const input = setup();
  const result = await createCatalogRecord(input);
  expect(result).toMatchObject({
    packageFormat: "deb",
    distribution: "debian",
    publicationGeneration: null,
    record: {
      package: { format: "deb", version: "15.2.0", provenance: { url: "/package.json" } },
      repository_integrity: { status: "passed" },
    },
  });
  expect(input.validate).toHaveBeenCalledWith(
    {
      repository_integrity: { status: "passed" },
      provenance_verification: { status: "verified" },
    },
    { coreField: "package_core", label: "package" },
  );
});

test("builds immutable image metadata and validates both records", async () => {
  const input = setup({
    entries: [
      ["package-only", "0"],
      ["image", "ghcr.io/example/gluster:latest"],
      ["digest", "sha256:image"],
      ["package-candidate", "package-1"],
      ["base-image", "debian:12"],
      ["base-image-digest", "sha256:base"],
      ["provenance", "/image.json"],
      ["container-validation-file", "container.json"],
      ["image-aliases", "latest,stable"],
    ],
    settings: {
      packageOnly: false,
      imageReference: "ghcr.io/example/gluster:latest",
      imageDigest: "sha256:image",
    },
  });
  const result = await createCatalogRecord(input);
  expect(result.record.image).toMatchObject({
    repository: "ghcr.io/example/gluster",
    exact_tag: "latest",
    aliases: ["latest", "stable"],
    base: { digest: "sha256:base", short: "base" },
  });
  expect(input.validate).toHaveBeenCalledTimes(2);
});

test("rejects incomplete publication metadata", async () => {
  await expect(
    createCatalogRecord(setup({ entries: [["package-provenance", ""]] })),
  ).rejects.toThrow("requires package provenance");
  const image = setup({ settings: { packageOnly: false } });
  await expect(createCatalogRecord(image)).rejects.toThrow("immutable digest");
  const missingBase = setup({
    entries: [
      ["package-only", "0"],
      ["image", "repo:tag"],
      ["digest", "sha256:x"],
    ],
    settings: { packageOnly: false, imageReference: "repo:tag", imageDigest: "sha256:x" },
  });
  await expect(createCatalogRecord(missingBase)).rejects.toThrow(
    "package candidate and immutable base image",
  );
});

test("uses defaults for optional package fields and the built-in validator", async () => {
  const input = setup({
    entries: [["validation-file", ""]],
  });
  input.args.delete("suite");
  input.args.set("package-version", "15.2.1");
  input.args.set("source-ref", "refs/tags/v15.2.0");
  input.args.set("source-commit", "abcdef123456");
  input.args.set("generation", "generation-1");
  input.args.set("provenance", "/package.json");
  input.args.delete("package-provenance");
  delete input.validate;
  const result = await createCatalogRecord(input);
  expect(result).toMatchObject({
    packageFormat: "deb",
    publicationGeneration: "generation-1",
    packageProvenanceUrl: "/package.json",
    record: {
      source: { ref: "refs/tags/v15.2.0", commit: "abcdef123456" },
      package: { suite: null, version: "15.2.1" },
    },
  });
});

test("validates image provenance and container metadata requirements", async () => {
  const base = [
    ["package-only", "0"],
    ["image", "repo:tag"],
    ["digest", "sha256:x"],
    ["package-candidate", "package-1"],
    ["base-image", "debian:12"],
    ["base-image-digest", "sha256:base"],
  ];
  const input = setup({
    entries: base,
    settings: { packageOnly: false, imageReference: "repo:tag", imageDigest: "sha256:x" },
  });
  input.args.delete("package-provenance");
  await expect(createCatalogRecord(input)).rejects.toThrow("requires package and image provenance");
  input.args.set("provenance", "/image.json");
  input.args.set("package-provenance", "/package.json");
  await expect(createCatalogRecord(input)).rejects.toThrow("requires container validation");
});

test("builds an RPM record with default distribution and custom repository", async () => {
  const input = setup();
  input.args.delete("distribution");
  input.args.set("rpm-repo", "/custom/rpm/repodata");
  const result = await createCatalogRecord(input);
  expect(result).toMatchObject({
    distribution: "centos-stream",
    packageFormat: "rpm",
    record: { rpm_repo: "/custom/rpm/repodata" },
  });
  const fallback = setup();
  fallback.args.delete("distribution");
  const generated = await createCatalogRecord(fallback);
  expect(generated.record.rpm_repo).toBe("/el10/x86_64/stable/");
});
