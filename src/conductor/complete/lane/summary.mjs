import lanePassed from "./passed.mjs";
export default function summarizeLanes({ results, lanes, log }) {
  const passed = results.filter(lanePassed).length;
  log(
    "lane summary",
    results
      .map((result, index) => {
        const status = lanePassed(result)
          ? result.value.status === "dry-run"
            ? "dry-run"
            : result.value.changed
              ? "published"
              : "unchanged"
          : "failed";
        return lanes[index].id + "=" + status;
      })
      .join(" "),
  );
  log("run completed", `${passed}/${results.length} lanes successful`);
  return passed !== results.length;
}
