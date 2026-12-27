import path from "node:path";

export default async function validatePublicationCatalog({
  results,
  lanes,
  publicationRoot,
  readMetadata,
  findReleaseConsistencyIssues,
}) {
  const catalog = await readMetadata(path.join(publicationRoot, "metadata/catalog.json"), {
    required: ["schema", "stable", "preview", "packages", "images"],
  });
  const checkpoints = Object.fromEntries(
    results.flatMap((result, index) =>
      result.status === "fulfilled" ? [[lanes[index].id, result.value]] : [],
    ),
  );
  const failures = [...findReleaseConsistencyIssues({ checkpoints, catalog })];
  const laneFailures = [];
  for (let index = 0; index < lanes.length; index += 1) {
    const outcome = results[index];
    if (outcome.status !== "fulfilled")
      laneFailures.push(
        `${lanes[index].id}: lane did not complete successfully: ${outcome.reason?.message || String(outcome.reason)}`,
      );
  }
  return { catalog, failures, laneFailures };
}
