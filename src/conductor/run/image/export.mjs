import inspectOciImage from "../../image/inspect-oci.mjs";

export default async function exportOciImage({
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
  expectedLabels,
  run,
  rm,
}) {
  let worker;
  let verified = false;
  let buildTerminated = false;
  try {
    worker = await reserveBuildWorker({ lane: lane.id, signal });
    try {
      await runBuildctl({
        worker,
        context: context.context,
        dockerfile: context.dockerfile,
        output,
        outputType: "oci",
        namedContexts: context.namedContexts,
        buildArgs,
        logFile,
        run,
        signal: worker.signal,
      });
      buildTerminated = true;
    } catch (error) {
      if (worker.signal?.aborted) error.workerAuthorityLost = true;
      if (error?.remoteBuildMayBeRunning === false) buildTerminated = true;
      throw error;
    }
    const image = await inspectOciImage({ image: source, expectedLabels, run });
    try {
      await worker.verify();
      worker.signal?.throwIfAborted();
    } catch (error) {
      throw Object.assign(new Error("Image worker authority check failed", { cause: error }), {
        workerAuthorityLost: true,
      });
    }
    verified = true;
    return { worker, image };
  } finally {
    try {
      if (worker) {
        if (verified) await worker.release();
        else {
          try {
            if (buildTerminated) await rm(output, { force: true });
          } finally {
            if (buildTerminated) await worker.release();
            else
              await worker.exclude(
                `request ${requestId}, lane ${lane.id}: BuildKit export termination is uncertain`,
              );
          }
        }
      }
    } finally {
      await rm(context.context, { recursive: true, force: true });
    }
  }
}
