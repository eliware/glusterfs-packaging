import path from "node:path";
import publicationEnvironment from "./package-candidate/environment.mjs";
import preparePackageCandidate from "./package-candidate/validation.mjs";
import snapshot from "./package-candidate/snapshot.mjs";
import createPublicationDiagnostics from "./package-candidate/diagnostics.mjs";
import run from "../lib/run.mjs";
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
  if (!mode || !candidate || !candidateRoot)
    throw new Error("usage: publish-package-candidate.mjs stable|preview ID CANDIDATE_DIR");
  return snapshot({
    root: candidateRoot,
    mode,
    candidate,
    run: dependencies.run || run,
    publish: (folder, result) =>
      publishVerified(mode, candidate, folder, { ...result, build_log: "" }, dependencies),
  });
}

async function publishVerified(mode, candidate, candidateRoot, result, dependencies) {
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
  const rpmDir = path.join(candidateRoot, "rpm");
  const packageFormat = "rpm";
  await diagnostic(`start mode=${mode} candidate=${candidate} root=${candidateRoot}`);
  await diagnostic(`inputs rpm=${rpmDir}`);
  const packageRoot = rpmDir;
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
    [path.join(root, "bin/publish-candidate.mjs"), mode, candidate, rpmDir],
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
      }),
    },
  );
  await diagnostic("repository publication complete");
  log(`Published ${mode} package candidate ${candidate}`);
}
