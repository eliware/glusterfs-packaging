export default function createPackageBuildResult({ environment, builderImage, sourceCommit }) {
  return {
    package_format: environment.PACKAGE_FORMAT,
    channel: environment.CHANNEL,
    distribution: environment.TARGET_OS,
    suite: environment.DEB_SUITE || "",
    source_ref: environment.SOURCE_REF,
    source_commit: sourceCommit,
    version: environment.GLUSTER_VERSION,
    package_version: environment.PACKAGE_VERSION,
    builder_image: builderImage,
    build_log: "build.log",
    smoke_stage: "pending",
  };
}
