import { test, expect } from "@jest/globals";
import buildReleaseCardHtml from "../../../src/release/report/card-html.mjs";

const render = (platforms) =>
  buildReleaseCardHtml({
    data: { platforms, versions: ["15.2.0"], validation: { passed: 3, total: 4 } },
    baseUrl: "https://example.test",
    status: "PASSED",
    statusColor: "#00ff00",
    logoData: "data:image/svg+xml;base64,abc",
    runId: "run<&>",
    successful: 2,
    resultCount: 3,
    packageCount: 1,
    images: 1,
  });

test("renders escaped release metadata, package links, images, and platform results", () => {
  const card = render([
    {
      label: "Debian <12>",
      failures: [],
      packages: [
        { format: "DEB", channel: "stable", version: "15.2.0", provenance: "/proof.json" },
        { format: "DEB", channel: "preview", version: "15.3.0", provenance: "proof.json" },
      ],
      images: [
        { image: "ghcr.io/example/app<&>", url: "https://example.test/image" },
        { image: "ghcr.io/example/no-link" },
      ],
    },
    { label: "Failed host", failures: ["failed"], packages: [], images: [] },
  ]);
  expect(card.html).toContain("Debian &lt;12&gt;");
  expect(card.html).toContain("run&lt;&amp;&gt;");
  expect(card.fields.find((field) => field.name === "Packages").value).toContain(
    "https://example.test/proof.json",
  );
  expect(card.fields.find((field) => field.name === "Images").value).toContain(
    "ghcr.io/example/app&lt;&amp;&gt;",
  );
  expect(card.fields.find((field) => field.name === "Operating systems").value).toContain(
    "✕ Failed host",
  );
});

test("renders empty artifact fields and no-version fallback text", () => {
  const card = buildReleaseCardHtml({
    data: { platforms: [], versions: [], validation: { passed: 0, total: 0 } },
    baseUrl: "https://example.test",
    status: "FAILED",
    statusColor: "#ff0000",
    logoData: "logo",
    runId: "run-2",
    successful: 0,
    resultCount: 0,
    packageCount: 0,
    images: 0,
  });
  expect(card.html).toContain("release metadata");
  expect(card.fields.map((field) => field.value)).toEqual([
    "No artifacts",
    "No artifacts",
    "No artifacts",
    "0/0 checks passed",
  ]);
});
