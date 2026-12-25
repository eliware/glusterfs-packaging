import createLaneServices from "./lane-services.mjs";
import createPackageWorkflowCheckpoints from "./package/workflow-checkpoints.mjs";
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
  const paths = services.createPackagePaths(services.env);
  const workflowCheckpoints = (lane) =>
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
  const buildLocalPackage = async (lane, fields, pendingWorkflow) => {
    if (options.dryRun) return { dry_run: true };
    const actions = services.createActionsClient({
      token: services.env("CONDUCTOR_GITHUB_TOKEN", ""),
      repository: services.env("CONDUCTOR_GITHUB_REPOSITORY", "eliware/glusterfs-packaging"),
    });
    return services.runPackageWorkflow({
      lane,
      fields,
      actions,
      env: services.env,
      randomUUID: services.randomUUID,
      mkdir: services.mkdir,
      readdir: services.readdir,
      writeFile: services.writeFile,
      readFile: services.readFile,
      pendingWorkflow,
      ...workflowCheckpoints(lane),
      runSmokePackage: async (smokeInput) => {
        const tokenFile = services.env(
          "CONDUCTOR_KUBERNETES_TOKEN_FILE",
          "/var/run/secrets/kubernetes.io/serviceaccount/token",
        );
        const token = (await services.readFile(tokenFile, "utf8")).trim();
        const apiRoot = services.env(
          "CONDUCTOR_KUBERNETES_API",
          `https://${services.env("KUBERNETES_SERVICE_HOST", "kubernetes.default.svc")}:${services.env("KUBERNETES_SERVICE_PORT_HTTPS", "443")}`,
        );
        return services.runKubernetesSmokeJob({
          request: services.createKubernetesClient({ apiRoot, token }),
          environment: Object.fromEntries(
            [
              "CONDUCTOR_SMOKE_NAMESPACE",
              "CONDUCTOR_SMOKE_PVC",
              "CONDUCTOR_WORKSPACE_PVC_SUBPATH",
              "CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH",
              "CONDUCTOR_SMOKE_NODE_SELECTOR",
              "CONDUCTOR_SMOKE_IMAGE_PULL_SECRET",
            ].map((name) => [name, services.env(name, "")]),
          ),
          ...smokeInput,
          workspaceRoot: options.config.workspaceRoot,
          smokeResultRoot: options.config.smokeResultRoot,
          image: smokeInput.builderImage,
          readFile: services.readFile,
          mkdir: services.mkdir,
          log: runtime.log,
          signal: runtime.signal,
        });
      },
    });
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
    stageCheckpoints,
    saveStageCheckpoint,
    publishedPackage,
    buildLocalPackage,
    dryRun: options.dryRun,
    force: options.force,
    previous: runContext.previous,
    runId: runContext.runId,
  };
  return {
    laneContext,
    runLane: (lane) => services.runConductorLane(lane, laneContext),
    publicationQueue: publication.waitForPublications,
    publicationErrors: publication.errors,
    stageCheckpoints,
  };
}
