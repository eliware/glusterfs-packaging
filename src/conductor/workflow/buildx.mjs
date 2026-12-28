export default async function runBuildx({ execute, builderName, createArguments, build }) {
  let created = false;
  let result;
  let failure;
  try {
    await execute("docker", createArguments);
    created = true;
    await execute("docker", ["buildx", "inspect", "--bootstrap"]);
    result = await build();
  } catch (error) {
    failure = error;
  } finally {
    if (created) {
      try {
        await execute("docker", ["buildx", "rm", builderName]);
      } catch (error) {
        failure = failure
          ? new AggregateError([failure, error], "package build and Buildx cleanup both failed")
          : new Error("could not remove the temporary Buildx builder", { cause: error });
      }
    }
  }
  if (failure) throw failure;
  return result;
}
