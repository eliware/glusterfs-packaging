// A rejected authority check must survive Promise.allSettled.
export default function authority({ signal, verifyAuthority }) {
  let lost;
  const verify = async () => {
    if (lost) throw lost;
    try {
      signal?.throwIfAborted();
      await verifyAuthority?.();
      signal?.throwIfAborted();
    } catch (error) {
      lost = error;
      throw error;
    }
    if (lost) throw lost;
  };
  const protect =
    (operation) =>
    async (...args) => {
      await verify();
      return operation(...args);
    };
  return { verify, protect };
}
