export default function isDockerHubReference(reference) {
  const value = String(reference).split("@")[0].split(":")[0];
  return (
    !value.includes("/") || value.startsWith("docker.io/") || value.startsWith("index.docker.io/")
  );
}
