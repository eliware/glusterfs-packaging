export default function sleepOrAbort(duration, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason || new Error("smoke Job was cancelled"));
      return;
    }
    const finish = () => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    };
    const timer = setTimeout(finish, duration);
    const cancel = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      reject(signal.reason || new Error("smoke Job was cancelled"));
    };
    signal?.addEventListener("abort", cancel, { once: true });
  });
}
