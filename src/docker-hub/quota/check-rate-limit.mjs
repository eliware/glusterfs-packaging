import { default as dockerHubBasicAuthorization } from "../auth/basic-authorization.mjs";
import { default as readDockerHubCredentials } from "../auth/read-credentials.mjs";
import isDockerHubReference from "./reference.mjs";
import parseDockerHubQuotaHeaders from "./headers.mjs";
import requestDockerHubQuotaToken from "./token.mjs";
import requestDockerHubQuotaManifest from "./manifest.mjs";
export default async function checkDockerHubRateLimit(
  references,
  fetchImpl = globalThis.fetch,
  {
    credentials = null,
    minimumRemaining = 24,
    readCredentials = readDockerHubCredentials,
    basicAuthorization = dockerHubBasicAuthorization,
    isReference = isDockerHubReference,
  } = {},
) {
  if (
    !references.some(
      (reference) => isReference(reference) && !/@sha256:[0-9a-f]{64}$/i.test(String(reference)),
    )
  )
    return { checked: false };
  credentials ||= await readCredentials();
  if (!credentials)
    throw new Error(
      "Docker Hub authentication is required; run docker login or set DOCKERHUB_USERNAME and DOCKERHUB_TOKEN",
    );
  const token = await requestDockerHubQuotaToken(fetchImpl, basicAuthorization(credentials));
  const response = await requestDockerHubQuotaManifest(fetchImpl, token);
  return parseDockerHubQuotaHeaders(response, minimumRemaining);
}
