export default async function handleDockerHubOutage({ error, notifyFailure }) {
  await notifyFailure("Docker Hub preflight failed", error);
  process.exitCode = 1;
  return { completedNoOp: false };
}
