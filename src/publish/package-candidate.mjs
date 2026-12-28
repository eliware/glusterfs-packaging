import path from "node:path";
import publicationEnvironment from "./package-candidate/environment.mjs";
import preparePackageCandidate from "./package-candidate/prepare.mjs";
import createPublicationDiagnostics from "./package-candidate/diagnostics.mjs";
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
  if (!mode || !candidate || !candidateRoot)
    throw new Error("usage: publish-package-candidate.mjs stable|preview ID CANDIDATE_DIR");
  const diagnostic = createPublicationDiagnostics({ readEnv, append: dependencies.append });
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
