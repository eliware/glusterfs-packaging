export default function createPublicationQueue({ runId, log, notifyFailure }) {
  let queue = Promise.resolve();
  const errors = [];
  const enqueuePublication = (label, task) => {
    const operation = queue.then(async () => {
      log(`${label}: publication started`);
      const result = await task();
      log(`${label}: publication finished`);
      return result;
    });
    queue = operation.catch((error) => {
      void notifyFailure(`${label} publication failed`, error, [{ name: "Run", value: runId }]);
      errors.push({ label, error });
      log(
        `${label}: publication failed`,
        [error.message, error.stderr, error.stdout].filter(Boolean).join(" | ") || String(error),
      );
    });
    return operation;
  };
  return { enqueuePublication, waitForPublications: () => queue, errors };
}
