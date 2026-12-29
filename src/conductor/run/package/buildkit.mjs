import path from "node:path";
import listCandidateFiles from "../../workflow/candidate-files.mjs";
import resolvePackageBuilder from "../../package/builder.mjs";
import completePackageBuild from "./buildkit/complete.mjs";
import verifyPackageFiles from "./buildkit/verify/files.mjs";
import verifyPackageMetadata from "./buildkit/verify/package/metadata.mjs";

export default async function runPackageBuildKit({
  lane,
  fields,
  sourceRoot = "/app",
  nodeRuntimeImage,
  nodeRuntimeDigest,
  env,
  createRequestId,
  pendingBuild,
  reserveBuildWorker,
  createBuildContext,
  runBuildctl,
  run,
  mkdir,
  exists,
  readdir,
  stat,
  readFile,
  rm,
  writeFile,
  rename,
  runSmokePackage,
  signBuildProof,
  verifyBuildProof,
  refreshCandidateManifest,
  recordFailedBuild,
  recordPendingBuild = async () => {},
  recordSmokePassed = async () => {},
}) {
  const conductorRevision = env("CONDUCTOR_SOURCE_REVISION", "");
  if (!/^[a-f0-9]{40}$/.test(conductorRevision))
    throw new Error("CONDUCTOR_SOURCE_REVISION must be a full commit SHA");
  const { builderImage } = resolvePackageBuilder({ lane, env });
  if (!/^sha256:[a-f0-9]{64}$/.test(nodeRuntimeDigest || ""))
    throw new Error("package Node runtime must resolve to a SHA256 digest");
  if (!/^ghcr\.io\/eliware\/centos10-node26(?::[a-zA-Z0-9_.-]+)?$/.test(nodeRuntimeImage || ""))
    throw new Error("package Node runtime must use the approved GHCR image and digest");
  const resolvedNodeRuntime = `ghcr.io/eliware/centos10-node26@${nodeRuntimeDigest}`;
  if (pendingBuild?.status === "package-build-pending")
    throw new Error("pending package build requires recovery");
  const requestId = createRequestId();
  const attempt = 1;
  if (!/^\d+$/.test(requestId || "")) throw new Error("package build request ID must be decimal");
  const output = `${fields.candidate_dir}.build-${requestId}-${attempt}`;
  const logFile = `${output}.log`;
  const contextRoot = path.join(fields.workspace_dir, "contexts", requestId, String(attempt));
  const buildArgs = [
    `NODE_RUNTIME_IMAGE=${resolvedNodeRuntime}`,
    `BUILDER_IMAGE=${builderImage}`,
    `PACKAGE_FORMAT=${lane.format}`,
    `CHANNEL=${fields.channel}`,
    `SOURCE_REF=${lane.sourceRef}`,
    `SOURCE_COMMIT=${lane.sourceCommit}`,
    `GLUSTER_VERSION=${lane.version}`,
    `PACKAGE_VERSION=${lane.packageVersion}`,
    `TARGET_OS=${lane.distribution}`,
    `DEB_SUITE=${lane.suite || "none"}`,
  ];
  const buildContext = await createBuildContext({ sourceRoot, contextRoot, lane });
  if (await exists(output))
    throw new Error(`${lane.id} build output already exists and needs recovery`);
  await mkdir(path.dirname(output), { recursive: true });
  const pending = { requestId, attempt, builderImage, conductorRevision, lane, fields };
  await recordPendingBuild(pending);
  const retire = async () => {
    if (!(await exists(fields.candidate_dir))) await recordFailedBuild?.(pending);
  };
  let reservation;
  try {
    reservation = await reserveBuildWorker({ lane: lane.id });
  } catch (error) {
    await retire();
    throw error;
  }
  let files;
  let exportVerified = false;
  let buildTerminated = false;
  try {
    try {
      await runBuildctl({
        worker: reservation,
        context: buildContext.context,
        dockerfile: buildContext.dockerfile,
        output,
        logFile,
        run,
        signal: reservation.signal,
        buildArgs,
      });
      buildTerminated = true;
    } catch (error) {
      if (error?.remoteBuildMayBeRunning === false) buildTerminated = true;
      throw error;
    }
    files = await listCandidateFiles({ root: output, readdir, stat, readFile });
    files.sort((left, right) => left.name.localeCompare(right.name));
    verifyPackageFiles(lane, files);
    await verifyPackageMetadata({ lane, root: output, files, run });
    await reservation.verify();
    exportVerified = true;
  } finally {
    if (exportVerified) await reservation.release();
    else {
      try {
        await rm(output, { recursive: true, force: true });
      } finally {
        if (buildTerminated) {
          await reservation.release();
          await retire();
        } else
          await reservation.exclude(
            `request ${requestId}, attempt ${attempt}, lane ${lane.id}: BuildKit termination is uncertain`,
          );
      }
    }
  }
  return completePackageBuild({
    ...pending,
    output,
    files,
    nodeRuntimeDigest,
    buildArgs,
    readFile,
    readdir,
    stat,
    writeFile,
    signBuildProof,
    verifyBuildProof,
    env,
    run,
    rename,
    exists,
    refreshCandidateManifest,
    runSmokePackage,
    recordSmokePassed,
  }).catch(async (error) => {
    if (error.terminalSmokeFailure === true)
      await recordFailedBuild({ ...pending, stage: "smoke-1" });
    else await retire();
    throw error;
  });
}
