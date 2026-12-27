export default function readDockerHubEnvironmentCredentials(environment = process.env) {
  const username = environment.DOCKERHUB_USERNAME;
  const token = environment.DOCKERHUB_TOKEN;
  return username && token ? { username, password: token } : null;
}
