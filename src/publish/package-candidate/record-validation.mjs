import path from "node:path";

export default async function updateCandidateValidation({
  validationFile,
  candidateRoot,
  packageFormat,
  result,
  has,
  read,
  write,
  assertRecord,
  markVerified,
}) {
  if (await has(validationFile)) {
    const validation = JSON.parse(await read(validationFile, "utf8"));
    assertRecord(validation, { coreField: "package_core", label: `${packageFormat} package` });
    const verified = markVerified(
      validation,
      "candidate package metadata, checksums, and signatures verified",
    );
    await write(validationFile, `${JSON.stringify(verified, null, 2)}\n`);
    if (result.validation) result.validation = verified;
    await write(
      path.join(candidateRoot, ".provenance-record.json"),
      `${JSON.stringify(
        {
          ...JSON.parse(await read(path.join(candidateRoot, ".provenance-record.json"), "utf8")),
          validation: verified,
        },
        null,
        2,
      )}\n`,
    );
  }
}
