export default function createRunCancellation({ request, repository, api }) {
  async function cancelRun(runId) {
    await request(`${api}/repos/${repository}/actions/runs/${encodeURIComponent(runId)}/cancel`, {
      method: "POST",
    });
  }
  return (activeRun) => {
    if (activeRun && activeRun.status !== "completed") void cancelRun(activeRun.id).catch(() => {});
  };
}
