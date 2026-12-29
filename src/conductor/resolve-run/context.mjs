import createResolveDependencies from "./dependencies.mjs";
export default async function resolveRunContext({ options, runtime, dependencies }) {
  const services = createResolveDependencies(dependencies);
  const runContext = await services.startConductorRun({
    compactTimestamp: services.compactTimestamp,
    createRunId: services.createRunId,
    stateRoot: options.config.stateRoot,
    mkdir: services.mkdir,
    createConductorStatus: services.createConductorStatus,
    log: runtime.log,
    dryRun: options.dryRun,
    readFile: services.readFile,
    readMetadata: services.readMetadata,
    stateFile: options.config.stateFile,
    metadataVersion: services.metadataVersion,
    assertMetadataVersion: services.assertMetadataVersion,
  });
  const resolvedInputs = await services.resolveConductorRunInputs({
    env: dependencies.env,
    log: runtime.log,
    retryUpstream: runtime.retryUpstream,
    run: dependencies.run,
    checkGitHubRateLimit: services.checkGitHubRateLimit,
    checkDockerHubPreflight: services.checkDockerHubPreflight,
    resolveBaseImageDigests: services.resolveBaseImageDigests,
    dockerAuthFile: services.dockerAuthFile,
    isDockerHubReference: services.isDockerHubReference,
    defaultBaseImages: services.defaultBaseImages,
    assertFloatingBaseImageReferences: services.assertFloatingBaseImageReferences,
    previous: runContext.previous,
    dateStamp: services.dateStamp,
    buildLanes: services.buildLanes,
    force: options.force,
    packageCheckpointInputsMatch: services.packageCheckpointInputsMatch,
    isImageCheckpointValid: services.isImageCheckpointValid,
  });
  return { runContext, resolvedInputs };
}
