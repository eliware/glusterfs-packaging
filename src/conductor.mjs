import createConductorDependencies from "./conductor/dependencies.mjs";
export default async function runConductor(overrides) {
  const dependencies = { ...createConductorDependencies(), ...overrides };
  const options = dependencies.readConductorOptions({ argv: dependencies.processObject.argv });
  const { dryRun, helpRequested } = options;
  if (helpRequested) {
    dependencies.consoleObject.log(dependencies.CONDUCTOR_HELP);
    dependencies.processObject.exit(0);
    return;
  }
  const { repositoryCommitScript, lockDir, skipPublication, stateRoot } = options.config;
  await dependencies.validateConductorRoots({
    workspace: options.config.workspaceRoot,
    state: options.config.stateRoot,
    logs: options.config.logRoot,
    scratch: options.config.scratchRoot,
    smokeResults: options.config.smokeResultRoot,
    staging: options.config.publicationRoot,
    live: options.config.liveRoot,
  });
  let statusDirectory = "";
  let conductorStatus;
  let completedNoOp = false;
  let publicationReady = false;
  const { log, notifyFailure, withLocalStageLock, NoOpRun, retryUpstream } =
    dependencies.createConductorRuntime({
      env: dependencies.env,
      notifyConductor: dependencies.notifyConductor,
      createLocalStageLock: dependencies.createLocalStageLock,
      retryUpstreamOperation: dependencies.retryUpstreamOperation,
      stateRoot,
      consoleObject: dependencies.consoleObject,
    });
  await dependencies.mkdir(stateRoot, { recursive: true });
  await dependencies.acquireRunLock({
    lockDir,
    mkdir: dependencies.mkdir,
    readFile: dependencies.readFile,
    writeFile: dependencies.writeFile,
    rm: dependencies.rm,
    parseJson: dependencies.parseJson,
    stringifyJson: dependencies.stringifyJson,
    isoTimestamp: dependencies.isoTimestamp,
    pid: dependencies.processObject.pid,
    kill: dependencies.processObject.kill.bind(dependencies.processObject),
  });
  const leaseController = new AbortController();
  let kubernetesLease;
  try {
    kubernetesLease = await dependencies.acquireConductorLease({
      env: dependencies.env,
      readFile: dependencies.readFile,
      createKubernetesClient: dependencies.createKubernetesClient,
      acquireKubernetesLease: dependencies.acquireKubernetesLease,
      processId: dependencies.processObject.pid,
      controller: leaseController,
    });
    const signal = leaseController.signal;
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
      runtime: { log, notifyFailure, withLocalStageLock, NoOpRun, retryUpstream, signal },
      dependencies: {
        atomicWrite: dependencies.atomicWrite,
        env: dependencies.env,
        exists: dependencies.exists,
        readFile: dependencies.readFile,
        readdir: dependencies.readdir,
        repoRoot: dependencies.repoRoot,
        run: dependencies.run,
        writeFile: dependencies.writeFile,
        mkdir: dependencies.mkdir,
        runInteractive: dependencies.runInteractive,
        rm: dependencies.rm,
        appendFile: dependencies.appendFile,
        notifyConductor: dependencies.notifyConductor,
        tempDir: dependencies.tempDir,
        assertValidationRecord: dependencies.assertValidationRecord,
        markPublicationVerified: dependencies.markPublicationVerified,
      },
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
        notifyConductor: dependencies.notifyConductor,
      },
    });
    publicationReady = outcome.publicationReady;
  } catch (error) {
    const outcome = await dependencies.handleRunFailure({
      error,
      NoOpRun,
      DockerHubRateLimitError: dependencies.DockerHubRateLimitError,
      GitHubRateLimitError: dependencies.GitHubRateLimitError,
      DockerHubUnavailableError: dependencies.DockerHubUnavailableError,
      log,
      notifyFailure,
      notifyConductor: dependencies.notifyConductor,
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
        run: dependencies.run,
        log,
        notifyFailure,
        lockDir,
      });
    } finally {
      await kubernetesLease?.release();
    }
  }
}
