import path from "node:path";
import { default as defaultNotifyConductor } from "../discord-notifier/notify.mjs";
import { default as defaultRun } from "../lib/run.mjs";
import { repoRoot } from "../lib/values.mjs";

export default async function runConductorService(overrides = {}) {
  const processContext = overrides.process || process;
  const consoleContext = overrides.console || console;
  const run = overrides.run || defaultRun;
  const notifyConductor = overrides.notifyConductor || defaultNotifyConductor;
  const conductor =
    overrides.conductor ||
    processContext.env.CONDUCTOR_SERVICE_CONDUCTOR ||
    path.join(repoRoot, "bin/conductor.mjs");
  let phase = "dry-run";

  try {
    consoleContext.log("[conductor-service] starting dry-run preflight");
    await run(processContext.execPath, [conductor, "--dry-run"], { stream: true });
    phase = "wet-run";
    consoleContext.log("[conductor-service] dry-run passed. Starting wet-run.");
    await run(processContext.execPath, [conductor, "--wet-run"], { stream: true });
    consoleContext.log("[conductor-service] wet-run completed");
  } catch (error) {
    consoleContext.error(`[conductor-service] ${phase} failed: ${error.message}`);
    await notifyConductor({
      title: `Conductor ${phase} failed`,
      description:
        phase === "dry-run"
          ? "The safety preflight failed; the wet-run was not started."
          : "The wet-run process failed after passing the safety preflight.",
      status: "failure",
      fields: [
        { name: "Phase", value: phase },
        { name: "Error", value: error.message },
      ],
    });
    processContext.exitCode = 1;
  }
}
