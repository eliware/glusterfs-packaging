import exchange from "../../package/jobs/exchange.mjs";
import path from "node:path";
import listCandidateFiles from "../../workflow/candidate-files.mjs";
import resolvePackageBuilder from "../../package/builder.mjs";
import completePackageBuild from "./local/complete.mjs";
import verifyPackageFiles from "./local/verify/files.mjs";
import verifyPackageMetadata from "./local/verify/package/metadata.mjs";

export default async function runPackageJob(options) {
  const {
    lane,
    fields,
    env,
    createRequestId,
    pendingBuild,
    verifyAuthority,
    verifyStorage = exchange,
    dispatch,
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
  } = options;
  verifyStorage();
  const conductorRevision = env("CONDUCTOR_SOURCE_REVISION", "");
  if (!/^[a-f0-9]{40}$/.test(conductorRevision))
    throw new Error("CONDUCTOR_SOURCE_REVISION must be a full commit SHA");
  const { builderImage } = resolvePackageBuilder({ lane, env });
  const nodeRuntimeDigest = builderImage.split("@")[1];
  if (pendingBuild?.status === "package-build-pending")
    throw new Error("pending package build requires recovery");
  const requestId = createRequestId();
  const attempt = options.nextPackageAttempt?.() ?? 1;
  if (!/^\d+$/.test(requestId || "")) throw new Error("package build request ID must be decimal");
  const output = `${fields.candidate_dir}.build-${requestId}-${attempt}`;

  const buildArgs = [
    `CONDUCTOR_IMAGE=${builderImage}`,
    `PACKAGE_FORMAT=${lane.format}`,
    `CHANNEL=${fields.channel}`,
    `SOURCE_REF=${lane.sourceRef}`,
    `SOURCE_COMMIT=${lane.sourceCommit}`,
    `GLUSTER_VERSION=${lane.version}`,
    `PACKAGE_VERSION=${lane.packageVersion}`,
    `TARGET_OS=${lane.distribution}`,
  ];
  if (await exists(output))
    throw new Error(`${lane.id} build output already exists and needs recovery`);
  verifyStorage();
  await mkdir(path.dirname(output), { recursive: true });
  const pending = { requestId, attempt, builderImage, conductorRevision, lane, fields };
  await recordPendingBuild(pending);
  const retire = async () => {
    if (!(await exists(fields.candidate_dir))) await recordFailedBuild?.(pending);
  };
  let files, job;

  try {
    job = await dispatch({
      ...options,
      ...pending,
      verifyStorage,
      verifyAuthority,
      output,
      buildArgs,
      record: async (identity) => {
        pending.job = identity;
        await recordPendingBuild(pending);
      },
    });

    files = await listCandidateFiles({ root: output, readdir, stat, readFile });
    files.sort((left, right) => left.name.localeCompare(right.name));
    verifyPackageFiles(lane, files);
    await verifyPackageMetadata({ lane, root: output, files, run });
    await verifyAuthority();
  } catch (error) {
    if (!options.signal?.aborted) {
      await verifyAuthority();
      verifyStorage();
      await rm(output, { recursive: true, force: true });
      await retire();
    }
    throw error;
  }
  verifyStorage();
  return completePackageBuild({
    ...pending,
    job,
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
      await recordFailedBuild({ ...pending, stage: "smoke-test" });
    else await retire();
    throw error;
  });
}
