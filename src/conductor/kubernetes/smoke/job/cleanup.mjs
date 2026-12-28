export default async function cleanupSmokeJob({ deleteJob, signal, request, jobUrl }) {
  if (!deleteJob || signal?.aborted) return;
  try {
    await request(jobUrl, {
      method: "DELETE",
      body: { apiVersion: "v1", kind: "DeleteOptions", propagationPolicy: "Background" },
    });
  } catch (error) {
    throw new Error("could not delete the privileged smoke Job", { cause: error });
  }
}
