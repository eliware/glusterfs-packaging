export default async function initializeConductor({ dependencies, options }) {
  const { dryRun, config } = options;
  const { lockDir, stateRoot } = config;
  if (!dryRun || dependencies.processObject.env?.KUBERNETES_SERVICE_HOST)
    dependencies.verifyStorage(config);
  await dependencies.validateConductorRoots({
    workspace: config.workspaceRoot,
    state: config.stateRoot,
    logs: config.logRoot,
    scratch: config.scratchRoot,
    smokeResults: config.smokeResultRoot,
    staging: config.publicationRoot,
    live: config.liveRoot,
  });
  const runtime = dependencies.createConductorRuntime({
    env: dependencies.env,
    notifyConductor: dependencies.notifyConductor,
    createLocalStageLock: dependencies.createLocalStageLock,
    retryUpstreamOperation: dependencies.retryUpstreamOperation,
    stateRoot,
    consoleObject: dependencies.consoleObject,
  });
  if (dryRun) return { runtime, runLockAcquired: false };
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
  return { runtime, runLockAcquired: true };
}
