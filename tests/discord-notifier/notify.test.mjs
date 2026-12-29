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

test("uses the warning color for a partial run", async () => {
  webhook = "https://discord.example/webhook";
  await expect(
    notifyConductor({
      title: "Partial run",
      description: "An optional target failed",
      status: "warning",
    }),
  ).resolves.toBe(true);
  expect(sendMessage.mock.calls[0][0].body.embeds[0].color).toBe(0xf5c451);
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

test("keeps command output private and lets the service send one summary", async () => {
  webhook = "https://discord.example/webhook";
  const message = {
    status: "failure",
    title: "secret",
    description: "secret".repeat(100000),
    fields: [
      { name: "Error", value: "secret" },
      { name: "Run", value: "123" },
    ],
  };
  process.env.CONDUCTOR_SERVICE_CHILD = "1";
  try {
    await notifyConductor(message);
  } finally {
    delete process.env.CONDUCTOR_SERVICE_CHILD;
  }
  await notifyConductor(message);
  expect(sendMessage).toHaveBeenCalledTimes(1);
  const sent = JSON.stringify(sendMessage.mock.calls);
  expect(sent).not.toContain("secret");
  expect(sent).toContain("123");
  await notifyConductor({ ...message, title: "Conductor wet-run failed" });
  expect(JSON.stringify(sendMessage.mock.calls[1])).toContain("Conductor wet-run failed");
});
