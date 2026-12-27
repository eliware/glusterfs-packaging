export default function createImagePipelineCommands({ execute, executeInteractive, buildLog }) {
  return {
    loggedRun: (command, args, options = {}) =>
      execute(command, args, {
        ...options,
        stream: true,
        logFile: buildLog,
        silent: true,
        captureStream: false,
      }),
    loggedInteractive: (command, args, options = {}) =>
      executeInteractive(command, args, {
        ...options,
        logFile: buildLog,
        silent: true,
      }),
  };
}
