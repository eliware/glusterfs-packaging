export default function createWorkerReservations({ reserve, release, capacity = 1 }) {
  if (!Number.isInteger(capacity) || capacity < 1)
    throw new Error("worker reservation capacity must be a positive integer");
  let active = 0;
  const waiters = [];
  async function acquire() {
    while (active >= capacity) await new Promise((resolve) => waiters.push(resolve));
    active += 1;
    try {
      const lease = await reserve();
      return async () => {
        try {
          await release(lease);
        } finally {
          active -= 1;
          waiters.shift()?.();
        }
      };
    } catch (error) {
      active -= 1;
      waiters.shift()?.();
      throw error;
    }
  }
  return async function withWorkerReservation(action) {
    const done = await acquire();
    try {
      return await action();
    } finally {
      await done();
    }
  };
}
