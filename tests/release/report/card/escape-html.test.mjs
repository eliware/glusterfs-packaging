import { expect, test } from "@jest/globals";
import escapeHtml from "../../../../src/release/report/card/escape-html.mjs";

test("escapes HTML text and converts non-string values", () => {
  expect(escapeHtml(`<tag attr="value">' & 5`)).toBe(
    "&lt;tag attr=&quot;value&quot;&gt;&#39; &amp; 5",
  );
  expect(escapeHtml(42)).toBe("42");
});
