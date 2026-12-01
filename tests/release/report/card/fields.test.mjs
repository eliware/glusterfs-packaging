import { expect, test } from "@jest/globals";
import buildReleaseCardFields from "../../../../src/release/report/card/fields.mjs";

test("builds escaped release artifact fields and provenance links", () => {
  const fields = buildReleaseCardFields({
    baseUrl: "https://example.test/base",
    data: {
      platforms: [
        {
          label: "Debian <12>",
          failures: [],
          packages: [
            { format: "DEB", channel: "stable", version: "15.2.0", provenance: "/proof.json" },
            { format: "DEB", channel: "preview", version: "15.3.0", provenance: "proof-2.json" },
            { format: "DEB", channel: "testing", version: "15.4.0" },
          ],
          images: [
            { image: "ghcr.io/example/app<&>", url: "https://example.test/image?x=1&y=2" },
            { image: "ghcr.io/example/no-link" },
          ],
        },
        { label: "Failed host", failures: ["failure"], packages: [], images: [] },
      ],
      validation: { passed: 3, total: 4 },
    },
  });
  expect(fields).toEqual([
    { name: "Operating systems", value: "✓ Debian <12>\n✕ Failed host" },
    {
      name: "Packages",
      value:
        "Debian &lt;12&gt;: DEB stable 15.2.0 ([provenance](https://example.test/base/proof.json))\n" +
        "Debian &lt;12&gt;: DEB preview 15.3.0 ([provenance](https://example.test/base/proof-2.json))\n" +
        "Debian &lt;12&gt;: DEB testing 15.4.0",
    },
    {
      name: "Images",
      value:
        "Debian &lt;12&gt;: ghcr.io/example/app&lt;&amp;&gt; ([GHCR](https://example.test/image?x=1&amp;y=2))\n" +
        "Debian &lt;12&gt;: ghcr.io/example/no-link",
    },
    { name: "Validation", value: "3/4 checks passed" },
  ]);
});

test("uses empty artifact labels and a zero validation total", () => {
  expect(
    buildReleaseCardFields({
      baseUrl: "https://example.test",
      data: { platforms: [], validation: { passed: 0 } },
    }),
  ).toEqual([
    { name: "Operating systems", value: "No artifacts" },
    { name: "Packages", value: "No artifacts" },
    { name: "Images", value: "No artifacts" },
    { name: "Validation", value: "0/0 checks passed" },
  ]);
});
