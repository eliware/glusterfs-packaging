import { redactText } from "@eliware/common/redact";
import path from "node:path";
import { createHash } from "node:crypto";
import createPackageBuildProof from "./proof.mjs";
import createPackageBuildResult from "../../../workflow/result.mjs";
import listCandidateFiles from "../../../workflow/candidate-files.mjs";
import verifyPackageBuildOutput from "./verify/output.mjs";
import sanitizeBuildLog from "../../../../lib/sanitize-log.mjs";

const hash = (value) => createHash("sha256").update(value).digest("hex");

export default async function completePackageBuild({
  lane,
  fields,
  output,
  files,
  requestId,
  attempt,
  conductorRevision,
  builderImage,
  job,
  nodeRuntimeDigest,
  buildArgs,
  platform = "linux/amd64",
  readFile,
  readdir,
  stat,
  writeFile,
  rename,
  exists,
  refreshCandidateManifest,
  runSmokePackage,
  recordSmokePassed,
  signBuildProof,
  verifyBuildProof,
  env,
  run,
}) {
  const buildLog = Buffer.from(
    redactText(sanitizeBuildLog(await readFile(`${output}.log`))),
    "utf8",
  );
  await writeFile(path.join(output, "build.log"), buildLog);
  const build = createPackageBuildProof({
    requestId,
    attempt,
    lane,
    conductorRevision,
    builderImage,
    nodeRuntimeDigest,
    buildArgs,
    platform,
    files,
    job,
    log: buildLog,
  });
  await signBuildProof({
    candidateDir: output,
    proof: build,
    format: lane.format,
    env,
    run,
    writeFile,
  });
  await verifyBuildProof({ candidateDir: output, run });
  const result = {
    ...createPackageBuildResult({
      environment: {
        PACKAGE_FORMAT: lane.format,
        CHANNEL: lane.channel,
        TARGET_OS: lane.distribution,
        DEB_SUITE: lane.suite || "",
        SOURCE_REF: lane.sourceRef,
        PACKAGE_VERSION: lane.packageVersion,
        GLUSTER_VERSION: lane.version,
      },
      builderImage,
      sourceCommit: lane.sourceCommit,
    }),
    build,
    smoke_stage: "pending",
  };
  await writeFile(path.join(output, "result.json"), `${JSON.stringify(result, null, 2)}\n`);
  const bundle = { schema: 1, request_id: requestId, lane: lane.id, attempt, files: build.outputs };
  await writeFile(path.join(output, "bundle.json"), `${JSON.stringify(bundle, null, 2)}\n`);
  await refreshCandidateManifest({ candidateDir: output, packageDir: output });
  const candidateFiles = await listCandidateFiles({ root: output, readdir, stat, readFile });
  verifyPackageBuildOutput({
    files: candidateFiles,
    bundle,
    expected: { request_id: requestId, lane: lane.id, attempt },
    proof: build,
  });
  if (await exists(fields.candidate_dir))
    throw new Error(`${lane.id} candidate path already exists and needs recovery`);
  await rename(output, fields.candidate_dir);
  const candidateDigest = `sha256:${hash(Buffer.from(JSON.stringify(build.outputs)))}`;
  const validation = await runSmokePackage({
    lane,
    runId: fields.conductor_run_id,
    requestId,
    attempt,
    candidateDigest,
    candidateDir: fields.candidate_dir,
    builderImage,
  });
  result.validation = validation;
  result.smoke_stage = "smoke-1";
  await writeFile(
    path.join(fields.candidate_dir, "validation.json"),
    `${JSON.stringify(validation, null, 2)}\n`,
  );
  await writeFile(
    path.join(fields.candidate_dir, "result.json"),
    `${JSON.stringify(result, null, 2)}\n`,
  );
  await refreshCandidateManifest({
    candidateDir: fields.candidate_dir,
    packageDir: fields.candidate_dir,
  });
  await recordSmokePassed({
    requestId,
    attempt,
    conductorRevision,
    lane,
    result,
    validation,
    candidateDir: fields.candidate_dir,
    conductorRunId: fields.conductor_run_id,
  });
  return {
    ...result,
    conductor_revision: conductorRevision,
    request_id: requestId,
    attempt,
    candidate_digest: candidateDigest,
    builder_image: builderImage,
  };
}
