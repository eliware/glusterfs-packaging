import { expect, test } from "@jest/globals";
import createImageRecord from "../../../../src/write/catalog/record/image.mjs";

const setup = () => ({
  args: new Map([
    ["package-candidate", "p1"],
    ["base-image", "debian:12"],
    ["base-image-digest", "sha256:abcdef"],
  ]),
  settings: { imageReference: "repo:tag", imageDigest: "sha256:image" },
  distribution: "debian",
  provenanceUrl: "/image",
  packageProvenanceUrl: "/package",
  containerValidation: {},
});

test("builds an immutable image record", () => {
  expect(createImageRecord(setup())).toMatchObject({
    repository: "repo",
    exact_tag: "tag",
    base: { digest: "sha256:abcdef", short: "abcdef" },
    package_provenance: { url: "/package" },
  });
});

test("requires image and package provenance", () => {
  expect(() => createImageRecord({ ...setup(), provenanceUrl: "" })).toThrow(
    "requires package and image provenance",
  );
  expect(() => createImageRecord({ ...setup(), containerValidation: null })).toThrow(
    "requires container validation",
  );
});
