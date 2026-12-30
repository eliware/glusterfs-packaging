import createConductorDependencies from "./conductor/dependencies.mjs";
import initializeConductor from "./conductor/initialize.mjs";
import createBuildWorkerRuntime from "./conductor/workers/runtime.mjs";
import createLaneDependencies from "./conductor/create-lane/dependencies.mjs";
export default async function runConductor(overrides) {
  const dependencies = { ...createConductorDependencies(), ...overrides };
  const options = dependencies.readConductorOptions({ argv: dependencies.processObject.argv });
  const { dryRun, helpRequested } = options;
  if (helpRequested) {
    dependencies.consoleObject.log(dependencies.CONDUCTOR_HELP);
    dependencies.processObject.exit(0);
    return;
  }
  const previousTraceLog = dependencies.processObject.env?.CONDUCTOR_TRACE_LOG;
  const { repositoryCommitScript, lockDir, skipPublication } = options.config;
  const { runtime, runLockAcquired } = await initializeConductor({ dependencies, options });
  let statusDirectory = "";
  let conductorStatus;
  let completedNoOp = false;
  let announcement;
  let publicationReady = false;
  const { log, notifyFailure, NoOpRun, retryUpstream } = runtime;
  const leaseController = dependencies.shutdown ?? new AbortController();
  let kubernetesLease;
  if (dryRun && dependencies.processObject.env)
    dependencies.processObject.env.CONDUCTOR_TRACE_LOG = "";
  try {
    if (!dryRun)
      kubernetesLease = await dependencies.acquireConductorLease({
        env: dependencies.env,
        readFile: dependencies.readFile,
        createKubernetesClient: dependencies.createKubernetesClient,
        acquireKubernetesLease: dependencies.acquireKubernetesLease,
        createReservationId: dependencies.createReservationId,
        controller: leaseController,
      });
    const { workers: buildWorkers, request: buildWorkerRequest } = await createBuildWorkerRuntime({
      dryRun,
      environment: dependencies.processObject.env || {},
      readFile: dependencies.readFile,
      loadBuildWorkers: dependencies.loadBuildWorkers,
      createBuildWorkerRequest: dependencies.createBuildWorkerRequest,
      createKubernetesClient: dependencies.createKubernetesClient,
    });
    const signal = leaseController.signal;
    const verifyAuthority = async () => {
      if (signal.aborted) throw signal.reason;
      await kubernetesLease?.verify?.();
      if (!dryRun) dependencies.verifyStorage(options.config);
    };
    await verifyAuthority();
    const { runContext, resolvedInputs } = await dependencies.resolveRunContext({
      options,
      runtime: { log, retryUpstream },
      dependencies: { env: dependencies.env, run: dependencies.run },
    });
    statusDirectory = runContext.statusDirectory;
    conductorStatus = runContext.conductorStatus;
    const laneExecution = dependencies.createLaneExecution({
      options,
      runContext,
      resolvedInputs,
      runtime: { ...runtime, signal, verifyAuthority },
      dependencies: createLaneDependencies({
        dependencies,
        buildWorkers,
        buildWorkerRequest,
        conductorLease: kubernetesLease,
      }),
    });
    const outcome = await dependencies.executeRunWorkflow({
      options,
      runContext,
      resolvedInputs,
      laneExecution,
      runtime: { log, notifyFailure, NoOpRun, signal },
      services: {
        writeState: dependencies.writeConductorRunState,
        validatePublication: dependencies.validatePublicationStages,
        complete: dependencies.completeConductorRun,
        metadataVersion: dependencies.METADATA_VERSION,
        atomicWrite: dependencies.atomicWrite,
        env: dependencies.env,
        runInteractive: dependencies.runInteractive,
        path: dependencies.path,
        repoRoot: dependencies.repoRoot,
        processEnv: dependencies.processObject.env,
        reconcileCatalog: dependencies.reconcileConductorCatalog,
        readFile: dependencies.readFile,
        validatePublishedArtifacts: dependencies.validatePublishedArtifacts,
        hasRequiredImageFailure: dependencies.hasRequiredImageFailure,
        generateReleaseReport: dependencies.generateReleaseReport,
        exists: dependencies.exists,
        notifyConductor: (message) => {
          if (message.report) announcement = message;
          else return dependencies.notifyConductor(message);
        },
        finalizePublication: dependencies.finalizePublication,
      },
    });
    publicationReady = outcome.publicationReady;
  } catch (error) {
    const suppressNotification = async () => false;
    const outcome = await dependencies.handleRunFailure({
      error,
      NoOpRun,
      DockerHubRateLimitError: dependencies.DockerHubRateLimitError,
      GitHubRateLimitError: dependencies.GitHubRateLimitError,
      DockerHubUnavailableError: dependencies.DockerHubUnavailableError,
      log,
      notifyFailure: dryRun ? suppressNotification : notifyFailure,
      notifyConductor: dryRun ? suppressNotification : dependencies.notifyConductor,
    });
    completedNoOp = outcome.completedNoOp;
    if (outcome.unhandled) throw outcome.unhandled;
  } finally {
    try {
      await dependencies.cleanupConductorRun({
        conductorStatus,
        statusDirectory,
        rm: dependencies.rm,
        repositoryCommitScript,
        dryRun,
        skipPublication,
        completedNoOp,
        completedSuccessfully: publicationReady,
        announce: async () => {
          if (announcement) await dependencies.notifyConductor(announcement);
        },
        run: dependencies.run,
        log,
        notifyFailure,
        lockDir: runLockAcquired ? lockDir : "",
      });
    } finally {
      try {
        await kubernetesLease?.release();
      } finally {
        if (dryRun && dependencies.processObject.env) {
          if (previousTraceLog === undefined)
            delete dependencies.processObject.env.CONDUCTOR_TRACE_LOG;
          else dependencies.processObject.env.CONDUCTOR_TRACE_LOG = previousTraceLog;
        }
      }
    }
  }
}
