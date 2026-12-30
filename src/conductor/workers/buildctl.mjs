import path from "node:path";

const requiredPath = (value, name) => {
  if (typeof value !== "string" || !path.isAbsolute(value))
    throw new Error(`BuildKit ${name} must be an absolute path`);
  return value;
};

export default async function runBuildctl({
  worker,
  context,
  dockerfile,
  output,
  buildArgs,
  platform = "linux/amd64",
  logFile,
  run,
  signal,
  outputType = "local",
  namedContexts = [],
}) {
  if (!worker?.id || !worker.endpoint || !worker.serverName)
    throw new Error("BuildKit worker identity is incomplete");
  const contextPath = requiredPath(context, "context path");
  const dockerfilePath = requiredPath(dockerfile, "Dockerfile path");
  const outputPath = requiredPath(output, "output path");
  if (!Array.isArray(buildArgs) || buildArgs.some((argument) => typeof argument !== "string"))
    throw new Error("BuildKit build arguments must be strings");
  if (!["local", "oci"].includes(outputType))
    throw new Error("BuildKit output type must be local or oci");
  if (
    !Array.isArray(namedContexts) ||
    namedContexts.some((context) => {
      if (!context || typeof context !== "object") return true;
      const { name, path: contextPath } = context;
      return (
        !/^[a-z][a-z0-9-]*$/.test(name || "") ||
        typeof contextPath !== "string" ||
        !path.isAbsolute(contextPath)
      );
    })
  )
    throw new Error("BuildKit named contexts require safe names and absolute paths");
  if (new Set(namedContexts.map(({ name }) => name)).size !== namedContexts.length)
    throw new Error("BuildKit named context names must be unique");
  if (typeof run !== "function") throw new Error("BuildKit command runner is required");
  if (signal?.aborted) throw signal.reason || new Error("BuildKit build was cancelled");

  try {
    await worker.verify();
  } catch (error) {
    error.remoteBuildMayBeRunning = false;
    throw error;
  }
  const args = [
    "--addr",
    worker.endpoint,
    "--tlscacert",
    requiredPath(worker.caFile, "CA path"),
    "--tlscert",
    requiredPath(worker.certFile, "client certificate path"),
    "--tlskey",
    requiredPath(worker.keyFile, "client key path"),
    "--tlsservername",
    worker.serverName,
    "build",
    "--frontend",
    "dockerfile.v0",
    "--local",
    `context=${contextPath}`,
    "--local",
    `dockerfile=${path.dirname(dockerfilePath)}`,
    "--opt",
    `filename=${path.basename(dockerfilePath)}`,
    "--opt",
    `platform=${platform}`,
  ];
  for (const argument of buildArgs) args.push("--opt", `build-arg:${argument}`);
  for (const { name, path: contextPath } of namedContexts) {
    args.push("--local", `${name}=${contextPath}`);
    args.push("--opt", `context:${name}=local:${name}`);
  }
  args.push("--output", `type=${outputType},dest=${outputPath}`);
  try {
    await run("buildctl", args, {
      stream: true,
      signal,
      logFile,
      silent: true,
      captureStream: false,
    });
  } catch (error) {
    error.remoteBuildMayBeRunning = !error.logOpenFailed;
    throw error;
  }
  try {
    await worker.verify();
  } catch (error) {
    error.remoteBuildMayBeRunning = false;
    throw error;
  }
}
