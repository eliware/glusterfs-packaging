export class DockerHubRateLimitError extends Error {
  constructor(message, retryAfterSeconds = 3600) {
    super(message);
    this.name = "DockerHubRateLimitError";
    this.code = "DOCKER_HUB_RATE_LIMIT";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
export class DockerHubUnavailableError extends Error {
  constructor(message, retryAfterSeconds = 30) {
    super(message);
    this.name = "DockerHubUnavailableError";
    this.code = "DOCKER_HUB_UNAVAILABLE";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
