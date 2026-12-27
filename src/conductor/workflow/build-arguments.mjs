import path from "node:path";

const required = (environment, name) => {
  const value = environment[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};

export default function createPackageBuildArguments({
  environment,
  output,
  builderName,
  builderImage,
  sourceRoot,
}) {
  const buildArguments = [
    ["BUILDER_IMAGE", builderImage],
    ["PACKAGE_FORMAT", required(environment, "PACKAGE_FORMAT")],
    ["CHANNEL", required(environment, "CHANNEL")],
    ["SOURCE_REF", required(environment, "SOURCE_REF")],
    ["SOURCE_COMMIT", required(environment, "SOURCE_COMMIT")],
    ["GLUSTER_VERSION", required(environment, "GLUSTER_VERSION")],
    ["PACKAGE_VERSION", required(environment, "PACKAGE_VERSION")],
    ["TARGET_OS", required(environment, "TARGET_OS")],
    ["DEB_SUITE", environment.DEB_SUITE || "none"],
  ];
  return [
    "buildx",
    "build",
    "--builder",
    builderName,
    "--progress",
    "plain",
    "--file",
    path.join(sourceRoot, "containers/workflow-package-build.Dockerfile"),
    ...buildArguments.flatMap(([name, value]) => ["--build-arg", `${name}=${value}`]),
    "--output",
    `type=local,dest=${output}`,
    sourceRoot,
  ];
}
