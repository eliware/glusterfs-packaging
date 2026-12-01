import { afterEach, expect, jest, test } from "@jest/globals";

const sendMessage = jest.fn(async () => ({ ok: true, status: 204 }));
let webhook = "https://discord.example/webhook";
const env = jest.fn((_name, fallback) => webhook || fallback);
jest.unstable_mockModule("@eliware/discord-webhook", () => ({ sendMessage }));
jest.unstable_mockModule("../src/lib.mjs", () => ({ env }));
const { notifyConductor } = await import("../src/discord-notifier.mjs");

afterEach(() => {
  webhook = "https://discord.example/webhook";
  sendMessage.mockReset().mockResolvedValue({ ok: true, status: 204 });
});

test("maps a partial run warning through the public notification module", async () => {
  await expect(
    notifyConductor({
      title: "Partial run",
      description: "An optional target failed",
      status: "warning",
    }),
  ).resolves.toBe(true);
  expect(sendMessage.mock.calls[0][0].body.embeds[0].color).toBe(0xf5c451);
});
