import { registerSignals } from "@eliware/common/signals";
import { registerHandlers } from "@eliware/common/errors";

export default async function launch(start, processObj = process) {
  const lifetime = new AbortController();
  const shutdown = new AbortController();
  try {
    // Keep the default Node.js error handling so a failed run cannot report success.
    registerHandlers({ processObj, events: ["warning"], signal: lifetime.signal });
    registerSignals({
      processObj,
      signal: lifetime.signal,
      exit: false,
      shutdownHook: () => {
        processObj.exitCode = 1;
        shutdown.abort(new Error("The conductor received a shutdown signal."));
      },
    });
    await start({ shutdown });
  } finally {
    lifetime.abort();
  }
}
