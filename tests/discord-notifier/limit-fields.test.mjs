import { expect, test } from "@jest/globals";
import limitFields from "../../src/discord-notifier/limit-fields.mjs";

test("keeps short field content and preserves the inline setting", () => {
  expect(limitFields([{ name: "Status", value: "Ready", inline: false }])).toEqual([
    { name: "Status", value: "Ready", inline: false },
  ]);
});

test("splits long fields into numbered fields and truncates long names", () => {
  const fields = limitFields([
    { name: "N".repeat(300), value: `${"x".repeat(1024)}\n${"y".repeat(1024)}` },
  ]);
  expect(fields).toHaveLength(2);
  expect(fields[0].name).toContain("(1/2)");
  expect(fields[0].name.length).toBeLessThanOrEqual(256);
  expect(fields[1].name).toContain("(2/2)");
  expect(fields[0].value).toBe("x".repeat(1024));
  expect(fields[1].value).toBe("y".repeat(1024));
});

test("handles empty values and enforces the embed character limit", () => {
  expect(limitFields([{ name: "Empty", value: null }])).toEqual([
    { name: "Empty", value: "", inline: true },
  ]);
  expect(limitFields([{ name: "A", value: "hidden" }], 5899)).toEqual([]);
  expect(limitFields([{ name: "Long", value: `${"x".repeat(1024)}\n` }])).toEqual([
    { name: "Long", value: "x".repeat(1024), inline: true },
  ]);
});

test("keeps at most twenty-five expanded fields", () => {
  const fields = limitFields(
    Array.from({ length: 26 }, (_, index) => ({
      name: `Field ${index}`,
      value: "value",
    })),
  );
  expect(fields).toHaveLength(25);
});
