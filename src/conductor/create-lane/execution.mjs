import createLaneServices from "../lane-services.mjs";
import createPackageWorkflowCheckpoints from "../package/workflow-checkpoints.mjs";

export default function createLaneExecution({
  options,
  runContext,
  resolvedInputs,
  runtime,
  dependencies,
}) {
  const services = { ...createLaneServices(), ...dependencies };
  const { stageCheckpoints, saveStageCheckpoint } = services.createStageCheckpoints({
    stateFile: options.config.stateFile,
    previous: runContext.previous,
    readJson: runContext.readJson,
    atomicWrite: services.atomicWrite,
  });
  const publication = services.createPublicationQueue({
    runId: runContext.runId,
    log: runtime.log,
    notifyFailure: runtime.notifyFailure,
  });
  const reserveBuildWorker = ({ lane, signal = runtime.signal }) =>
    services.reserveBuildWorker({
      lane: typeof lane === "string" ? lane : lane.id,
      workers: dependencies.buildWorkers,
      request: dependencies.buildWorkerRequest,
      acquireLease: dependencies.acquireKubernetesLease,
      createReservationId: dependencies.createReservationId,
      conductorLease: dependencies.conductorLease,
      signal,
    });
  const paths = services.createPackagePaths(services.env);
  const packageBuildCheckpoints = (lane) =>
    createPackageWorkflowCheckpoints({
      lane,
      stageCheckpoints,
      previous: runContext.previous,
      save: saveStageCheckpoint,
    });
  const publishedPackage = (lane, checkpoint) =>
    services.findPublishedPackage({
      lane,
      checkpoint,
      packageInputsMatch: resolvedInputs.packageInputsMatch,
      publishedPackageRoot: paths.publishedPackageRoot,
      env: services.env,
      exists: services.exists,
      readFile: services.readFile,
      signal: runtime.signal,
      readdir: services.readdir,
      log: runtime.log,
      repoRoot: services.repoRoot,
      run: services.run,
    });
  const provenance = services.createLaneProvenanceWriters({
    runId: runContext.runId,
    repoRoot: services.repoRoot,
    run: services.run,
    readFile: services.readFile,
    writeFile: services.writeFile,
    log: runtime.log,
    packageRepositoryUrl: paths.packageRepositoryUrl,
    env: services.env,
    mkdir: services.mkdir,
    exists: services.exists,
    runInteractive: services.runInteractive,
    rm: services.rm,
    dryRun: options.dryRun,
    skipPublication: options.config.skipPublication,
    baseImages: resolvedInputs.baseImages,
    baseImageDigests: resolvedInputs.baseImageDigests,
    writePackage: services.writePackageProvenance,
    writeImage: services.writeImageProvenance,
    writeImageFailure: services.writeImageFailureProvenance,
  });
  const buildLocalPackage = async (lane, fields, pendingBuild) => {
    if (options.dryRun) return { dry_run: true };
    await runtime.verifyAuthority?.();
    const result = await services.runPackageBuildKit({
      lane,
      fields,
      sourceRoot: services.repoRoot,
      nodeRuntimeImage: resolvedInputs.packageNodeRuntimeImage,
      nodeRuntimeDigest: resolvedInputs.packageNodeRuntimeDigest,
      env: services.env,
      createRequestId: services.createRequestId,
      pendingBuild,
      reserveBuildWorker,
      createBuildContext: (input) =>
        services.createPackageBuildContext({
          ...input,
          mkdir: services.mkdir,
          cp: services.cp,
          rm: services.rm,
          exists: services.exists,
        }),
      runBuildctl: services.runBuildctl,
      signBuildProof: services.signBuildProof,
      verifyBuildProof: services.verifyBuildProof,
      run: services.run,
      mkdir: services.mkdir,
      readdir: services.readdir,
      stat: services.stat,
      rm: services.rm,
      writeFile: services.writeFile,
      readFile: services.readFile,
      exists: services.exists,
      rename: services.rename,
      refreshCandidateManifest: services.writeCandidateManifest,
      ...packageBuildCheckpoints(lane),
      runSmokePackage: services.createPackageSmokeRunner({
        services,
        config: options.config,
        runtime,
      }),
    });
    await runtime.verifyAuthority?.();
    return result;
  };
  const laneContext = {
    ...options.config,
    ...runContext,
    ...resolvedInputs,
    ...runtime,
    ...paths,
    ...services,
    ...provenance,
    ...publication,
    reserveBuildWorker,
    stageCheckpoints,
    saveStageCheckpoint,
    publishedPackage,
    buildLocalPackage,
    dryRun: options.dryRun,
    force: options.force,
  };
  return {
    laneContext,
    runLane: async (lane) => {
      await runtime.verifyAuthority?.();
      const result = await services.runConductorLane(lane, laneContext);
      await runtime.verifyAuthority?.();
      return result;
    },
    publicationQueue: publication.waitForPublications,
    publicationErrors: publication.errors,
    stageCheckpoints,
  };
}
