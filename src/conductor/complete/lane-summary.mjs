export default function summarizeLanes({ results, lanes, hasRequiredImageFailure, log }) {
  const failed = results.some(
    (result, index) =>
      result.status === "rejected" ||
      (result.status === "fulfilled" &&
        hasRequiredImageFailure(lanes[index], result.value.image_failures)),
  );
  log(
    "lane summary",
    results
      .map((result, index) => {
        const lane = lanes[index];
        if (result.status === "rejected") return `${lane.id}=failed`;
        return `${lane.id}=${result.value.status === "partial" ? "partial" : "ok"}(${Object.keys(result.value.images || {}).length} images)`;
      })
      .join(" "),
  );
  log(
    "run completed",
    `${results.filter((result) => result.status === "fulfilled").length}/${results.length} lanes successful`,
  );
  return failed;
}
