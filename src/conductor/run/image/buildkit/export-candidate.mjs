import createImageBuildArguments from "../../../image/buildkit/arguments.mjs";
import expectedImageLabels from "../../../image/expected-labels.mjs";
import exportOciImage from "../export.mjs";

export default async function exportImageCandidate({
  lane,
  distribution,
  fields,
  requestId,
  signal,
  reserveBuildWorker,
  runBuildctl,
  context,
  output,
  logFile,
  run,
  rm,
}) {
  const source = `oci-archive:${output}:latest`;
  const labels = expectedImageLabels({ lane, distribution, fields });
  const buildArgs = createImageBuildArguments({ lane, distribution, fields });
  const result = await exportOciImage({
    lane,
    requestId,
    signal,
    reserveBuildWorker,
    runBuildctl,
    context,
    output,
    source,
    buildArgs,
    logFile,
    expectedLabels: labels,
    run,
    rm,
  });
  return { ...result, source, labels, buildArgs };
}
