import { isDeepStrictEqual as equal } from "node:util";
import createRecord from "../../write/image/record.mjs";
export default function validateImageResult({
  lane,
  distribution,
  imageResult,
  checkpoint,
  proof,
  catalog,
  checkMetadataDocument,
  checkValidationRecord,
  failures,
}) {
  if (!/^sha256:[a-f0-9]{64}$/.test(imageResult?.digest || ""))
    failures.push(`${lane.id}/${distribution}: missing image digest`);
  try {
    checkMetadataDocument(
      imageResult?.container_validation,
      `${lane.id}/${distribution} container validation`,
      ["run_id", "checks", "distributions"],
    );
    checkValidationRecord(imageResult.container_validation, {
      coreField: "container_core",
      label: `${lane.id}/${distribution} container`,
    });
  } catch (error) {
    failures.push(`${lane.id}/${distribution}: ${error.message}`);
  }
  const expectedCandidate = `${lane.id}-${lane.version}`;
  const matches = catalog.images.filter(
    (record) =>
      record.image?.digest === imageResult?.digest &&
      record.image?.reference === imageResult?.image,
  );
  const record = matches[0];
  const image = record?.image;
  const url = imageResult?.provenance ?? checkpoint?.provenance;
  const valid =
    matches.length === 1 &&
    Boolean(url) &&
    image.distribution === distribution &&
    image.package_candidate === expectedCandidate &&
    (record.source_commit ?? record.source?.commit) === lane.sourceCommit &&
    (!record.source || record.source.commit === lane.sourceCommit) &&
    image.provenance?.url === url &&
    image.package_provenance?.url === imageResult.package_provenance &&
    image.base_image === imageResult.base_image &&
    image.base?.digest === imageResult.base_image_digest;
  if (
    !valid ||
    !matchesProof({ lane, distribution, imageResult, checkpoint, proof, url, expectedCandidate })
  )
    failures.push(`${lane.id}/${distribution}: missing catalog image record`);
}

function matchesProof({
  lane,
  distribution,
  imageResult: r,
  checkpoint,
  proof,
  url,
  expectedCandidate,
}) {
  if (
    !checkpoint ||
    !proof ||
    !r.run_id ||
    !r.package_provenance ||
    !r.base_image ||
    !r.base_image_digest ||
    !r.packaging_commit
  )
    return false;
  const expected = createRecord({
    lane,
    distribution,
    imageResult: r,
    packageProvenanceUrl: r.package_provenance,
    runId: r.run_id,
  });
  const { build_log: _log, ...actual } = proof;
  const { provenance: _url, ...saved } = r;
  return (
    equal(actual, expected) &&
    checkpoint.provenance === url &&
    checkpoint.source_commit === lane.sourceCommit &&
    checkpoint.package_candidate === expectedCandidate &&
    checkpoint.distribution === distribution &&
    checkpoint.base_image === r.base_image &&
    checkpoint.base_image_digest === r.base_image_digest &&
    equal({ ...checkpoint.result, provenance: url }, { ...saved, provenance: url }) &&
    (checkpoint.result.provenance === undefined || checkpoint.result.provenance === url) &&
    r.version === lane.version &&
    r.distribution === distribution &&
    r.source_commit === lane.sourceCommit &&
    r.source_ref === lane.sourceRef &&
    r.package_candidate === expectedCandidate &&
    r.run_id === r.container_validation.run_id &&
    (!r.build ||
      (r.build.provider === "buildkit" &&
        r.build.request_id === r.request_id &&
        r.build.attempt === r.attempt &&
        r.build.manifest_digest === r.digest))
  );
}
