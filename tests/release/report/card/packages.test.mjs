import { test, expect } from "@jest/globals";
import formatReleasePackageField from "../../../../src/release/report/card/packages.mjs";

test("formats escaped package fields and provenance links", () => {
  expect(
    formatReleasePackageField(
      [
        {
          label: "Debian <12>",
          packages: [
            { format: "DEB", channel: "stable", version: "15.2.0", provenance: "proof.json" },
            { format: "DEB", channel: "preview", version: "15.3.0", provenance: "/proof-2.json" },
            { format: "DEB", channel: "testing", version: "15.4.0" },
          ],
        },
      ],
      "https://example.test",
    ),
  ).toBe(
    "Debian &lt;12&gt;: DEB stable 15.2.0 ([provenance](https://example.test/proof.json))\n" +
      "Debian &lt;12&gt;: DEB preview 15.3.0 ([provenance](https://example.test/proof-2.json))\n" +
      "Debian &lt;12&gt;: DEB testing 15.4.0",
  );
});

test("uses an empty artifact label when no packages exist", () => {
  expect(
    formatReleasePackageField([{ label: "Debian", packages: [] }], "https://example.test"),
  ).toBe("No artifacts");
});
