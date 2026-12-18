import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { default as env } from "../../lib/env.mjs";
import { default as isoTimestamp } from "../../serialization/iso-timestamp.mjs";
import { default as parseJson } from "../../serialization/parse-json.mjs";
import { default as stringifyJson } from "../../serialization/stringify-json.mjs";
import acquireRunLock from "../acquire-run-lock.mjs";

export default function createLocalStageLock({ stateRoot, log }) {
  const queues = new Map();
  return (stage, task) => {
    const previous = queues.get(stage) || Promise.resolve();
    const operation = previous
      .catch(() => {})
      .then(async () => {
        const lockDir = `${stateRoot}/local-${stage}.lock`;
        let initializationStarted;
        for (;;) {
          try {
            await acquireRunLock({
              lockDir,
              mkdir,
              readFile,
              writeFile,
              rm,
              parseJson,
              stringifyJson,
              isoTimestamp,
              pid: process.pid,
              kill: process.kill.bind(process),
            });
            break;
          } catch (error) {
            if (
              ![
                "another conductor run is already active",
                "conductor lock is being initialized",
              ].includes(error.message)
            )
              throw error;
            if (error.message === "conductor lock is being initialized") {
              initializationStarted ??= Date.now();
              if (Date.now() - initializationStarted >= 120000)
                throw new Error(`stage lock has no owner: ${lockDir}`);
            } else {
              initializationStarted = undefined;
            }
            log(`${stage} lock waiting`);
            await new Promise((resolve) =>
              setTimeout(resolve, Number(env("CONDUCTOR_LOCAL_LOCK_WAIT_MS", "1000"))),
            );
          }
        }
        try {
          return await task();
        } finally {
          await rm(lockDir, { recursive: true, force: true });
        }
      });
    queues.set(stage, operation);
    operation
      .finally(() => {
        if (queues.get(stage) === operation) queues.delete(stage);
      })
      .catch(() => {});
    return operation;
  };
}
