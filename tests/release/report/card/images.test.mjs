import { test, expect } from "@jest/globals";
import formatReleaseImageField from "../../../../src/release/report/card/images.mjs";

test("formats escaped image fields and GHCR links", () => {
  expect(
    formatReleaseImageField([
      {
        label: "Debian <12>",
        images: [{ image: "ghcr.io/example/app<&>", url: "https://example.test/?a=1&b=2" }],
      },
    ]),
  ).toBe(
    "Debian &lt;12&gt;: ghcr.io/example/app&lt;&amp;&gt; ([GHCR](https://example.test/?a=1&amp;b=2))",
  );
});

test("uses an empty artifact label when no images exist", () => {
  expect(formatReleaseImageField([{ label: "Debian", images: [] }])).toBe("No artifacts");
});
