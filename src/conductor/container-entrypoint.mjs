import prepareSigning from "./signing.mjs";
import path from "node:path";
import { default as run } from "../lib/run.mjs";
import { repoRoot } from "../lib/values.mjs";

export default async function startConductorContainer(overrides = {}) {
  const environment = overrides.environment || process.env;
  const execute = overrides.run || run;
  if (environment.KUBERNETES_SERVICE_HOST || environment.RPM_SIGNING_KEY)
    await (overrides.prepareSigning ?? prepareSigning)(environment, execute);
  if (environment.KUBERNETES_SERVICE_HOST && !environment.NODE_EXTRA_CA_CERTS)
    environment.NODE_EXTRA_CA_CERTS = "/var/run/secrets/kubernetes.io/serviceaccount/ca.crt";
  await execute(
    environment.NODE || process.execPath,
    [path.join(repoRoot, "bin/conductor/service.mjs")],
    { stream: true, signal: overrides.shutdown?.signal, env: environment },
  );
}
