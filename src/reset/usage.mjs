export default function showResetUsage(errorLog, exit) {
  for (const line of [
    "WARNING: reset-default removes the published repository and generated metadata.",
    "It also wipes conductor checkpoints and build workspaces.",
    "Lane ccaches stay unless RESET_CLEAR_CCACHE=1 is set.",
    "Run with --force only when you intend to restore seed state.",
    "",
    "Required configuration is supplied through environment variables:",
    "  RESET_PUBLICATION_ROOT=/path/to/publication-root",
    "  RESET_WORKSPACE_ROOT=/path/to/workspace-root",
    "  RESET_CONDUCTOR_ROOT=/path/to/conductor-state",
    "  RESET_CLEAR_CCACHE=1  # optional: remove all six lane caches",
    "",
    "Example:",
    "  RESET_PUBLICATION_ROOT=/path/to/publication-root \\",
    "  RESET_WORKSPACE_ROOT=/path/to/workspace-root \\",
    "  RESET_CONDUCTOR_ROOT=/path/to/conductor-state \\",
    "  RESET_CLEAR_CCACHE=1 \\",
    "  node bin/reset-default.mjs --force",
  ])
    errorLog(line);
  exit(2);
}
