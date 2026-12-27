import readImagePipelineSettings from "./settings.mjs";
import createImagePipelineCommands from "./commands.mjs";

export default function createImagePipelineConfig({
  readEnv,
  requireValue,
  root,
  execute,
  executeInteractive,
  log,
}) {
  const settings = readImagePipelineSettings({ readEnv, requireValue, root });
  return {
    ...settings,
    ...createImagePipelineCommands({ execute, executeInteractive, buildLog: settings.buildLog }),
    run: execute,
    log,
  };
}
