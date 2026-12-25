import { afterEach, test, expect, jest } from "@jest/globals";

let webhook = "";
let updaterWebhook = "";
const sendMessage = jest.fn(async () => ({ ok: true, status: 204 }));
let truncateFunction = (value) => String(value ?? "");
const env = jest.fn((name, fallback) => {
  if (name === "CONDUCTOR_UPDATER_WEBHOOK") return updaterWebhook || fallback;
  if (name === "CONDUCTOR_DISCORD_WEBHOOK") return webhook || fallback;
  return fallback;
});
jest.unstable_mockModule("@eliware/discord-webhook", () => ({ sendMessage }));
jest.unstable_mockModule("../../src/discord-notifier/truncate.mjs", () => ({
  default: (...args) => truncateFunction(...args),
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({ default: (() => ({ env }))()["env"] }));
const { default: notifyConductor } = await import("../../src/discord-notifier/notify.mjs");

afterEach(() => {
  webhook = "";
  updaterWebhook = "";
  truncateFunction = (value) => String(value ?? "");
  sendMessage.mockReset().mockResolvedValue({ ok: true, status: 204 });
  jest.restoreAllMocks();
});

test("sends updater notifications independently from Discord", async () => {
  webhook = "https://discord.example/webhook";
  updaterWebhook = "https://updater.example/api/webhooks/thread/secret";
  sendMessage.mockResolvedValueOnce({ ok: false, status: 503 });
  jest.spyOn(console, "warn").mockImplementation(() => {});
  await expect(notifyConductor({ title: "Release", description: "Complete" })).resolves.toBe(true);
  expect(sendMessage).toHaveBeenCalledTimes(2);
  expect(sendMessage.mock.calls.map(([request]) => request.url)).toEqual([
    "https://discord.example/webhook",
    "https://updater.example/api/webhooks/thread/secret",
  ]);
});

test("returns false when all configured destinations fail", async () => {
  webhook = "https://discord.example/webhook";
  updaterWebhook = "https://updater.example/api/webhooks/thread/secret";
  sendMessage.mockResolvedValue({ ok: false, status: 503 });
  jest.spyOn(console, "warn").mockImplementation(() => {});
  await expect(notifyConductor({ title: "Release", description: "Failed" })).resolves.toBe(false);
  expect(sendMessage).toHaveBeenCalledTimes(2);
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
    expect.stringMatching(
      /^\[conductor\] Discord webhook notification failed: webhook .* HTTP 503$/,
    ),
  );
});

test("returns false when the webhook request throws", async () => {
  webhook = "https://discord.example/webhook";
  sendMessage.mockRejectedValueOnce(new Error("network failure"));
  jest.spyOn(console, "warn").mockImplementation(() => {});
  await expect(notifyConductor({ title: "Release", description: "Failed" })).resolves.toBe(false);
});

test("returns false and warns when formatting fails", async () => {
  webhook = "https://discord.example/webhook";
  truncateFunction = () => {
    throw new Error("format failure");
  };
  jest.spyOn(console, "warn").mockImplementation(() => {});
  const invalidTitle = { replace: null, length: 0 };
  await expect(notifyConductor({ title: invalidTitle, description: "Failed" })).resolves.toBe(
    false,
  );
  expect(console.warn).toHaveBeenCalledWith(
    expect.stringContaining("[conductor] webhook notification failed:"),
  );
});
