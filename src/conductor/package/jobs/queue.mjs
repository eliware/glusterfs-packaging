export default function createQueue(limit = 3) {
  const pending = Array.from({ length: limit }, () => Promise.resolve());
  return async function schedule(task) {
    const next = pending.shift().then(task);
    pending.push(next.catch(() => {}));
    return next;
  };
}
