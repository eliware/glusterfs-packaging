export default async function cleanupSmokeJob({ deleteJob, request, jobUrl }) {
  if (!deleteJob) return;
  try {
    await request(jobUrl, {
      method: "DELETE",
      body: { apiVersion: "v1", kind: "DeleteOptions", propagationPolicy: "Background" },
    });
  } catch (error) {
    throw new Error("could not delete the smoke Job", { cause: error });
  }
}
