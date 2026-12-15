export default function createPackageBuildEnvironment({ lane, fields }) {
  return {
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
}
