import { test, expect } from "@jest/globals";
import releaseCardStyles from "../../../../src/release/report/card/styles.mjs";

test("sets the release status color and card layout styles", () => {
  const styles = releaseCardStyles("#00ff00");
  expect(styles).toContain("border: 3px solid #00ff00; color: #00ff00");
  expect(styles).toContain("width: 1200px; height: 630px");
  expect(styles).toContain("grid-template-columns: 1.35fr 1.55fr 1fr");
});
