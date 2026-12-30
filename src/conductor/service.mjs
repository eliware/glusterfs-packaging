import { default as defaultNotifyConductor } from "../discord-notifier/notify.mjs";
import { default as defaultRun } from "../lib/run.mjs";
import { repoRoot } from "../lib/values.mjs";
import resolveConductorPath from "./service/conductor-path.mjs";

export default async function runConductorService(overrides = {}) {
  const processContext = overrides.process || process;
  const consoleContext = overrides.console || console;
  const run = overrides.run || defaultRun;
  const notifyConductor = overrides.notifyConductor || defaultNotifyConductor;
  const conductor = resolveConductorPath({
    override: overrides.conductor,
    environment: processContext.env,
    root: repoRoot,
  });
  const childOptions = {
    stream: true,
    signal: overrides.shutdown?.signal,
    env: { ...processContext.env, CONDUCTOR_SERVICE_CHILD: "1" },
  };
  let phase = "dry-run";

  try {
    consoleContext.log("[conductor-service] starting dry-run preflight");
    await run(processContext.execPath, [conductor, "--dry-run"], childOptions);
    phase = "wet-run";
    consoleContext.log("[conductor-service] dry-run passed. Starting wet-run.");
    await run(processContext.execPath, [conductor, "--wet-run"], childOptions);
    consoleContext.log("[conductor-service] wet-run completed");
  } catch (error) {
    const runId =
      /^\[conductor\] run (\d{1,20}) started\b/m.exec(error.stdout)?.[1] ?? "unavailable";
    consoleContext.error(`[conductor-service] ${phase} failed`);
    await notifyConductor({
      title: `Conductor ${phase} failed`,
      description:
        phase === "dry-run"
          ? "The safety preflight failed; the wet-run was not started."
          : "The wet-run process failed after passing the safety preflight.",
      status: "failure",
      fields: [
        { name: "Phase", value: phase },
        { name: "Run", value: runId },
      ],
    });
    processContext.exitCode = 1;
  }
}
