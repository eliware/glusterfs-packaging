import { expect, test } from "@jest/globals";
import destinations from "../../src/discord-notifier/destinations.mjs";
test("deduplicates primary destinations before considering the fallback", () => {
  expect(destinations((name) => (name === "DISCORD_WEBHOOK" ? "fallback" : " a,b,a "))).toEqual([
    "a",
    "b",
  ]);
  expect(destinations((name) => (name === "DISCORD_WEBHOOK" ? "fallback" : ", "))).toEqual([
    "fallback",
  ]);
});
