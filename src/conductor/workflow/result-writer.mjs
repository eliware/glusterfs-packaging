import path from "node:path";
import listCandidateFiles from "./candidate-files.mjs";
import createPackageBuildResult from "./result.mjs";
import createBundleManifest from "./bundle-manifest.mjs";

export default async function writePackageBuildResult({
  environment,
  builderImage,
  sourceCommit,
  outputRoot,
  requestId,
  lane,
  workflowRevision,
  conductorRevision,
  runId,
  attempt,
  read,
  write,
  writeManifest,
  readdir,
  stat,
  maximumBytes = 1024 ** 3,
  maximumEntries = 10_000,
  maximumDepth = 32,
}) {
  await write(path.join(outputRoot, "build.log"), await read(`${outputRoot}.build.log`));
  const packageResult = createPackageBuildResult({ environment, builderImage, sourceCommit });
  await write(path.join(outputRoot, "result.json"), `${JSON.stringify(packageResult, null, 2)}\n`);
  await writeManifest({ candidateDir: outputRoot, packageDir: outputRoot });
  const files = await listCandidateFiles({
    root: outputRoot,
    readdir,
    stat,
    readFile: read,
    maximumBytes,
    maximumEntries,
    maximumDepth,
  });
  const manifest = createBundleManifest({
    request_id: requestId,
    lane,
    source_commit: sourceCommit,
    workflow_revision: workflowRevision,
    conductor_revision: conductorRevision,
    builder_image: builderImage,
    run_id: runId,
    attempt,
    files,
  });
  await write(path.join(outputRoot, "bundle.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}
