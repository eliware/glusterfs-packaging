import imageFields from "../fields.mjs";

export default function createLocalImageResult({ config, pushedDigest, validation }) {
  return {
    image: config.image,
    digest: pushedDigest || "local",
    ...imageFields(config),
    container_validation: validation,
    workflow: null,
    run_id: config.conductorRunId,
  };
}
