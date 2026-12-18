import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { default as run } from "../src/lib/run.mjs";
import { default as assertMetadataVersion } from "../src/metadata/version/assert/version.mjs";
import expectedImageLabels from "../src/image/labels/expected.mjs";
import validateImageLabels from "../src/image/labels/validate.mjs";
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const image = process.env.IMAGE;
  const validationFile = process.env.CONTAINER_VALIDATION_FILE;
  if (!image || !validationFile)
    throw new Error("IMAGE and CONTAINER_VALIDATION_FILE are required");
  const inspect = await run(
    process.env.CONTAINER_RUNTIME || "docker",
    ["image", "inspect", "--format", "{{json .Config.Labels}}", image],
    { capture: true },
  );
  const actual = JSON.parse(inspect.stdout.trim());
  const expected = expectedImageLabels({
    packageFormat: process.env.PACKAGE_FORMAT,
    version: process.env.VERSION,
    baseImageReference: process.env.BASE_IMAGE,
    baseImageDigest: process.env.BASE_IMAGE_DIGEST,
    distribution: process.env.DISTRIBUTION,
    packagingCommit: process.env.PACKAGING_COMMIT,
    sourceRef: process.env.SOURCE_REF,
    sourceCommit: process.env.SOURCE_COMMIT,
    packageCandidate: process.env.PACKAGE_CANDIDATE,
    packageProvenance: process.env.PACKAGE_PROVENANCE,
    repositoryUrl:
      process.env.PACKAGE_FORMAT === "rpm" ? process.env.RPM_REPO_URL : process.env.DEB_REPO_URL,
    repositoryMetadataSha256: process.env.RPM_METADATA_SHA256,
  });
  validateImageLabels(actual, expected);
  const validation = JSON.parse(await readFile(validationFile, "utf8"));
  assertMetadataVersion(validation, validationFile);
  validation.checks = { ...validation.checks, image_labels: { status: "passed" } };
  validation.image_labels = { status: "passed", fields: Object.keys(expected) };
  await writeFile(validationFile, `${JSON.stringify(validation, null, 2)}\n`);
  console.log(`Validated ${Object.keys(expected).length} image labels`);
}
