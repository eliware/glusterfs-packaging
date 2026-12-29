function throwIfAborted(signal) {
  if (signal?.aborted) throw signal.reason || new Error("Conductor run was cancelled");
}

export default async function executeRunWorkflow({
  options,
  runContext,
  resolvedInputs,
  laneExecution,
  runtime,
  services,
}) {
  const { lanes, inputs, baseImageReference, baseDigest } = resolvedInputs;
  const { runLane, publicationQueue, publicationErrors, stageCheckpoints, laneContext } =
    laneExecution;
  const { runId, previous } = runContext;
  const { dryRun, config } = options;
  const log = runtime.log;
  const signal = runtime.signal;
  throwIfAborted(signal);
  const { results, next } = await services.writeState({
    lanes,
    runLane,
    publicationQueue: publicationQueue(),
    publicationErrors,
    dryRun,
    runId,
    inputs,
    previous,
    stageCheckpoints,
    baseImageReference,
    baseDigest,
    notifyFailure: runtime.notifyFailure,
    log,
    NoOpRun: runtime.NoOpRun,
    metadataVersion: services.metadataVersion,
    stateFile: config.stateFile,
    atomicWrite: services.atomicWrite,
  });
  throwIfAborted(signal);
  const publicationFailed = await services.validatePublication({
    signal,
    dryRun,
    skipPublication: config.skipPublication,
    log,
    notifyFailure: runtime.notifyFailure,
    runId,
    rebuildCatalog: async () => {
      const publicationRoot = services.env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
      await services.runInteractive(
        "node",
        [
          services.path.join(services.repoRoot, "bin/rebuild-catalog.mjs"),
          "--publish-root",
          publicationRoot,
          "--output",
          services.path.join(publicationRoot, "metadata/catalog.json"),
        ],
        { env: services.processEnv, silent: true, signal },
      );
      log("catalog rebuilt from publication records");
    },
    reconcileCatalog: () =>
      services.reconcileCatalog({
        publicationRoot: services.env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
        metadataVersion: services.metadataVersion,
        readFile: services.readFile,
        atomicWrite: services.atomicWrite,
        log,
      }),
    validateFinalPublication: () =>
      services.validatePublishedArtifacts({
        results,
        lanes,
        publicationRoot: services.env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
        publishedPackageRoot: laneContext.publishedPackageRoot,
        log,
      }),
  });
  throwIfAborted(signal);
  const completion = await services.complete({
    results,
    lanes,
    next,
    publicationValidationFailed: publicationFailed,
    publicationErrors,
    runId,
    dryRun,
    env: services.env,
    hasRequiredImageFailure: services.hasRequiredImageFailure,
    log,
    generateReleaseReport: services.generateReleaseReport,
    exists: services.exists,
    notifyConductor: services.notifyConductor,
    finalizePublication: async () => {
      const publicationRoot = services.env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
      const active = JSON.parse(
        await services.readFile(
          services.path.join(publicationRoot, "metadata/active-generation.json"),
          "utf8",
        ),
      );
      return services.finalizePublication({
        publicationRoot,
        generation: active.generation,
        processEnv: services.processEnv,
        signal,
      });
    },
  });
  throwIfAborted(signal);
  return {
    completedSuccessfully: completion.successful,
    publicationReady: completion.publicationReady,
    results,
  };
}
