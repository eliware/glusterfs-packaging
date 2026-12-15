import createLaneServices from "./lane-services.mjs";
import path from "node:path";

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
  const publishedPackage = (lane, checkpoint) =>
    services.findPublishedPackage({
      lane,
      checkpoint,
      packageInputsMatch: resolvedInputs.packageInputsMatch,
      publishedPackageRoot: paths.publishedPackageRoot,
      env: services.env,
      exists: services.exists,
      readFile: services.readFile,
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
  const buildLocalPackage = async (lane, fields) => {
    if (options.dryRun) return { dry_run: true };
    const buildEnv = {
      ...process.env,
      PACKAGE_FORMAT: lane.format,
      CHANNEL: fields.channel,
      SOURCE_REF: lane.sourceRef,
      SOURCE_COMMIT: lane.sourceCommit,
      GLUSTER_VERSION: lane.version,
      PACKAGE_VERSION: lane.packageVersion,
      CANDIDATE_ID: fields.candidate_id,
      CANDIDATE_DIR: fields.candidate_dir,
      WORKSPACE_DIR: fields.workspace_dir,
      CONDUCTOR_RUN_ID: fields.conductor_run_id,
      TARGET_OS: lane.distribution,
      DEB_SUITE: lane.suite || "",
    };
    await runtime.withLocalStageLock("package-build", () =>
      services.run(
        "node",
        [path.join(services.repoRoot, "bin/build-local-package-candidate.mjs")],
        { capture: true, env: buildEnv },
      ),
    );
    return JSON.parse(
      await services.readFile(path.join(fields.candidate_dir, "result.json"), "utf8"),
    );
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
