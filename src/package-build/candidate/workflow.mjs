import env from "../../lib/env.mjs";
import createCandidateConfig from "./config.mjs";
export default function createWorkflowConfig() {
  const settings = createCandidateConfig();
  const { format, targetOs } = settings;
  const buildConfig =
    format === "rpm"
      ? "config/el10-x86_64.env"
      : `config/${targetOs === "ubuntu" ? "ubuntu-noble" : "debian-bookworm"}-amd64.env`;
  return {
    buildConfig,
    jobs: env("JOBS"),
    smokeNetwork: env("SMOKE_NETWORK") || "none",
    ...settings,
  };
}
