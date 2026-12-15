import path from "node:path";
import { exists, env, repoRoot, runInteractive } from "../lib.mjs";
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { assertValidationRecord, markPublicationVerified } from "../validation-schema.mjs";
export default async function publishPackageCandidate(
  mode,
  candidate,
  candidateRoot,
  dependencies = {},
) {
  const {
    has = exists,
    readEnv = env,
    root = repoRoot,
    executeInteractive = runInteractive,
    append = appendFile,
    read = readFile,
    write = writeFile,
    assertRecord = assertValidationRecord,
    markVerified = markPublicationVerified,
    log = console.log,
    environment = process.env,
  } = dependencies;
  if (!mode || !candidate || !candidateRoot)
    throw new Error("usage: publish-package-candidate.mjs stable|preview ID CANDIDATE_DIR");
  const debugLog = readEnv("PUBLICATION_DEBUG_LOG", "");
  const diagnostic = async (message) => {
    if (!debugLog) return;
    await append(debugLog, `[publish-package-candidate] ${new Date().toISOString()} ${message}\n`);
  };
  await diagnostic(`start mode=${mode} candidate=${candidate} root=${candidateRoot}`);
  const rpmDir = path.join(candidateRoot, "rpm");
  const debRoot = path.join(candidateRoot, "deb");
  const hasRpm = await has(rpmDir);
  const hasDeb = await has(debRoot);
  if (!hasRpm && !hasDeb) throw new Error(`candidate has no packages: ${candidateRoot}`);
  await diagnostic(`inputs rpm=${hasRpm ? rpmDir : "none"} deb=${hasDeb ? debRoot : "none"}`);
  let result = {};
  try {
    result = JSON.parse(await read(path.join(candidateRoot, "result.json"), "utf8"));
  } catch {
    // Candidate results are optional when package data supplies the defaults.
  }
  const packageFormat = result.package_format || (hasRpm ? "rpm" : "deb");
  const signed = await has(path.join(candidateRoot, ".packages-signed"));
  if (hasRpm && !signed) {
    await diagnostic(`signing RPM repository ${rpmDir}`);
    await executeInteractive(
      "node",
      [path.join(root, "bin/sign-repository.mjs"), rpmDir, path.join(candidateRoot, "rpm-stable")],
      { env: environment },
    );
    await diagnostic(`RPM repository signing complete ${path.join(candidateRoot, "rpm-stable")}`);
  }
  if (hasDeb && !signed) {
    await diagnostic(`signing APT repository ${debRoot}`);
    await executeInteractive("node", [path.join(root, "bin/sign-apt-repositories.mjs"), debRoot], {
      env: {
        ...environment,
        RELEASE_VERSION: result.version || readEnv("RELEASE_VERSION", "stable"),
      },
    });
    await diagnostic("APT repository signing complete");
  }
  const packageRoot = hasRpm
    ? rpmDir
    : path.join(debRoot, result.distribution, result.suite, "amd64", result.version);
  const validationFile = path.join(candidateRoot, "validation.json");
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
  const provenanceArgs = [
    "node",
    [
      path.join(root, "bin/write-package-provenance.mjs"),
      "--output-dir",
      candidateRoot,
      "--package-root",
      packageRoot,
      "--record-json",
      path.join(candidateRoot, ".provenance-record.json"),
      "--format",
      packageFormat,
    ],
  ];
  if (result.build_log && (await has(result.build_log)))
    provenanceArgs[1].push("--asset", "build-log", result.build_log);
  const validationAsset = path.join(candidateRoot, "validation.json");
  if (await has(validationAsset))
    provenanceArgs[1].push("--asset", "package-validation", validationAsset);
  const smoke2Asset = path.join(candidateRoot, "smoke-2.json");
  if (await has(smoke2Asset)) provenanceArgs[1].push("--asset", "package-smoke-2", smoke2Asset);
  await diagnostic(`writing package provenance packageRoot=${packageRoot}`);
  await executeInteractive(provenanceArgs[0], provenanceArgs[1], { env: environment });
  await executeInteractive("node", [
    path.join(root, "bin/verify-provenance.mjs"),
    candidateRoot,
    "--tree-root",
    packageRoot,
  ]);
  await diagnostic("provenance verification complete");
  const publishedCandidate = mode === "preview" ? candidate : "stable";
  const provenanceUrl =
    packageFormat === "rpm"
      ? `/el10/x86_64/${mode === "preview" ? `previews/${publishedCandidate}` : "stable"}/provenance.json`
      : `/${result.distribution}/${result.suite}/amd64/${mode === "preview" ? `previews/${publishedCandidate}` : "stable"}/provenance.json`;
  await diagnostic(`publishing candidate to repository mode=${mode}`);
  await executeInteractive(
    "node",
    [path.join(root, "bin/publish-candidate.mjs"), mode, candidate, hasRpm ? rpmDir : "-"],
    {
      env: {
        ...environment,
        RELEASE_VERSION: result.version || readEnv("RELEASE_VERSION", "stable"),
        VALIDATION_FILE: validationFile,
        DEB_ROOT: hasDeb ? debRoot : "",
        PACKAGE_ONLY: "1",
        RPM_ONLY: hasRpm ? "1" : "0",
        PACKAGE_FORMAT: packageFormat,
        PACKAGE_DISTRIBUTION: result.distribution || "centos-stream",
        PACKAGE_SUITE: result.suite || "",
        PACKAGE_VERSION: result.package_version || result.version || "stable",
        SOURCE_REF: result.source_ref || "unknown",
        SOURCE_COMMIT: result.source_commit || "unknown",
        PROVENANCE_ROOT: candidateRoot,
        PROVENANCE_URL: provenanceUrl,
      },
    },
  );
  await diagnostic("repository publication complete");
  log(`Published ${mode} package candidate ${candidate}`);
}
