export default function createConductorRuntime({
  env,
  notifyConductor,
  createLocalStageLock,
  retryUpstreamOperation,
  stateRoot,
  consoleObject,
}) {
  const log = (message, details = "") => {
    const suffix = details ? ` ${details}` : "";
    consoleObject.log(`[conductor] ${message}${suffix}`);
  };
  const notifyFailure = (title, error, fields = []) =>
    notifyConductor({
      title,
      description: error?.message || String(error),
      status: "failure",
      fields,
    });
  const attempts = Number(env("CONDUCTOR_UPSTREAM_ATTEMPTS", "6"));
  const backoffMs = Number(env("CONDUCTOR_UPSTREAM_BACKOFF_MS", "3000"));
  const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  const withLocalStageLock = createLocalStageLock({ stateRoot, log });
  class NoOpRun extends Error {
    constructor(runId, inputs, results) {
      super("no upstream or build inputs changed");
      this.runId = runId;
      this.inputs = inputs;
      this.results = results;
    }
  }
  const retryUpstream = (label, operation) =>
    retryUpstreamOperation({
      label,
      operation,
      attempts,
      backoffMs,
      sleep,
      random: Math.random,
      log,
      notifyFailure,
    });
  return { log, notifyFailure, withLocalStageLock, NoOpRun, retryUpstream };
}
