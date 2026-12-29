import path from "node:path";
import publicationEnvironment from "./package-candidate/environment.mjs";
import preparePackageCandidate from "./package-candidate/validation.mjs";
import signPackageCandidateRepositories from "./package-candidate/signing.mjs";
import createPublicationDiagnostics from "./package-candidate/diagnostics.mjs";
import loadPackageCandidateInputs from "./package-candidate/inputs.mjs";
import { default as exists } from "../lib/exists.mjs";
import { default as env } from "../lib/env.mjs";
import { repoRoot } from "../lib/values.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { default as assertValidationRecord } from "../validation-schema/assert-record.mjs";
import { default as markPublicationVerified } from "../validation-schema/publication-status.mjs";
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
    read = readFile,
    write = writeFile,
    assertRecord = assertValidationRecord,
    markVerified = markPublicationVerified,
    log = console.log,
    environment = process.env,
  } = dependencies;
  const diagnostic = createPublicationDiagnostics({ readEnv, append: dependencies.append });
  const inputs = await loadPackageCandidateInputs({
    mode,
    candidate,
    candidateRoot,
    has,
    read,
    prepared: dependencies.prepared,
  });
  if (inputs.direct) {
    const { default: snapshot } = await import("./package-candidate/snapshot.mjs");
    const { default: run } = await import("../lib/run.mjs");
    return snapshot({
      root: candidateRoot,
      mode,
      candidate,
      run: dependencies.run || run,
      publish: (folder) =>
        publishPackageCandidate(mode, candidate, folder, { ...dependencies, prepared: true }),
    });
  }
  const { rpmDir, debRoot, hasRpm, hasDeb, result, packageFormat } = inputs;
  await diagnostic(`start mode=${mode} candidate=${candidate} root=${candidateRoot}`);
  await diagnostic(`inputs rpm=${hasRpm ? rpmDir : "none"} deb=${hasDeb ? debRoot : "none"}`);
  const signed = await has(path.join(candidateRoot, ".packages-signed"));
  await signPackageCandidateRepositories({
    candidateRoot,
    rpmDir,
    debRoot,
    hasRpm,
    hasDeb,
    signed,
    result,
    root,
    environment,
    readEnv,
    executeInteractive,
    diagnostic,
  });
  const packageRoot = hasRpm
    ? rpmDir
    : path.join(debRoot, result.distribution, result.suite, "amd64", result.version);
  const { validationFile, provenanceArgs } = await preparePackageCandidate({
    candidateRoot,
    packageRoot,
    packageFormat,
    result,
    root,
    has,
    read,
    write,
    assertRecord,
    markVerified,
  });
  await diagnostic(`writing package provenance packageRoot=${packageRoot}`);
  await executeInteractive(provenanceArgs[0], provenanceArgs[1], { env: environment });
  await executeInteractive("node", [
    path.join(root, "bin/verify-provenance.mjs"),
    candidateRoot,
    "--tree-root",
    packageRoot,
  ]);
  await diagnostic("provenance verification complete");
  await diagnostic(`publishing candidate to repository mode=${mode}`);
  await executeInteractive(
    "node",
    [path.join(root, "bin/publish-candidate.mjs"), mode, candidate, hasRpm ? rpmDir : "-"],
    {
      env: publicationEnvironment({
        environment,
        readEnv,
        mode,
        candidate,
        candidateRoot,
        result,
        packageFormat,
        validationFile,
        hasRpm,
        hasDeb,
        debRoot,
      }),
    },
  );
  await diagnostic("repository publication complete");
  log(`Published ${mode} package candidate ${candidate}`);
}
