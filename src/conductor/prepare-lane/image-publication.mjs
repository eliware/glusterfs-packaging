import resolveImagePublicationRepository from "./image-publication/repository.mjs";
import verifyImagePublicationMetadata from "./image-publication/metadata.mjs";

export default async function prepareLaneImagePublication({
  lane,
  packageCheckpoint,
  packageRecord,
  skipPublication,
  env,
  packageRepositoryUrl,
  packageCandidateForPublication,
  publishedRepositoryPath,
  exists,
  run,
  log,
}) {
  return {
    ...resolveImagePublicationRepository({
      lane,
      packageCheckpoint,
      packageRecord,
      env,
      packageRepositoryUrl,
      packageCandidateForPublication,
      publishedRepositoryPath,
    }),
    ...(await verifyImagePublicationMetadata({
      lane,
      packageCheckpoint,
      skipPublication,
      publishedRepositoryPath,
      exists,
      run,
      log,
    })),
  };
}
