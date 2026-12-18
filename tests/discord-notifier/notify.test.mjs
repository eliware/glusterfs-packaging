import { afterEach, test, expect, jest } from "@jest/globals";

let webhook = "";
const sendMessage = jest.fn(async () => ({ ok: true, status: 204 }));
const env = jest.fn((_name, fallback) => webhook || fallback);
jest.unstable_mockModule("@eliware/discord-webhook", () => ({ sendMessage }));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({ default: (() => ({ env }))()["env"] }));
const { default: notifyConductor } = await import("../../src/discord-notifier/notify.mjs");

afterEach(() => {
  webhook = "";
  sendMessage.mockReset().mockResolvedValue({ ok: true, status: 204 });
  jest.restoreAllMocks();
});

test("returns false without a configured webhook", async () => {
  await expect(notifyConductor({ title: "Release", description: "Complete" })).resolves.toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
});

test("sends a formatted notification with report fields and a card image", async () => {
  webhook = "https://discord.example/webhook";
  await expect(
    notifyConductor({
      title: "Release complete",
      description: "The candidate passed validation.",
      status: "success",
      fields: [{ name: "Lane", value: "rpm-stable" }],
      report: {
        fields: [{ name: "Run", value: "run-1" }],
        cardUrl: "https://reports.example/run-1.png",
      },
    }),
  ).resolves.toBe(true);

  expect(sendMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "https://discord.example/webhook",
      timeoutMs: 10_000,
      body: expect.objectContaining({
        username: "GlusterFS Conductor",
        embeds: [
          expect.objectContaining({
            title: "Release complete",
            color: 0x2ecc71,
            fields: [
              { name: "Lane", value: "rpm-stable", inline: true },
              { name: "Run", value: "run-1", inline: true },
            ],
            image: { url: "https://reports.example/run-1.png" },
            thumbnail: { url: "https://glusterfs.eliware.org/assets/gluster-logo-thumb.webp" },
          }),
        ],
      }),
    }),
  );
});

test("uses the default status color and omits card properties", async () => {
  webhook = "https://discord.example/webhook";
  await expect(notifyConductor({ title: "Status", description: "Running" })).resolves.toBe(true);
  const body = sendMessage.mock.calls[0][0].body;
  expect(body.embeds[0].color).toBe(0x3498db);
  expect(body.embeds[0]).not.toHaveProperty("image");
  expect(body.embeds[0]).not.toHaveProperty("thumbnail");
});

test("uses the information color for unknown statuses", async () => {
  webhook = "https://discord.example/webhook";
  await notifyConductor({ title: "Status", description: "Running", status: "unknown" });
  expect(sendMessage.mock.calls[0][0].body.embeds[0].color).toBe(0x3498db);
});

test("returns false and warns when Discord rejects the message", async () => {
  webhook = "https://discord.example/webhook";
  sendMessage.mockResolvedValueOnce({ ok: false, status: 503 });
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  await expect(
    notifyConductor({ title: "Release", description: "Failed", status: "failure" }),
  ).resolves.toBe(false);
  expect(warn).toHaveBeenCalledWith(
    "[conductor] webhook notification failed: Discord webhook returned HTTP 503",
  );
});

test("returns false when the webhook request throws", async () => {
  webhook = "https://discord.example/webhook";
  sendMessage.mockRejectedValueOnce(new Error("network failure"));
  jest.spyOn(console, "warn").mockImplementation(() => {});
  await expect(notifyConductor({ title: "Release", description: "Failed" })).resolves.toBe(false);
});
