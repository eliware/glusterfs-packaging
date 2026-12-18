import { test, expect } from "@jest/globals";
import method from "../../src/discord-notifier/truncate.mjs";

test("keeps text within the limit and truncates longer text", () => {
  expect(method("short", 5)).toBe("short");
  expect(method("long message", 5)).toBe("long…");
});

test("handles empty values and non-positive limits", () => {
  expect(method(null, 10)).toBe("");
  expect(method("text", 0)).toBe("…");
  expect(method("text", -2)).toBe("…");
});

import {
  afterEach as m_src_discord_notifier_mjs_afterEach,
  expect as m_src_discord_notifier_mjs_expect,
  jest as m_src_discord_notifier_mjs_jest,
  test as m_src_discord_notifier_mjs_test,
} from "@jest/globals";
const m_src_discord_notifier_mjs_sendMessage = m_src_discord_notifier_mjs_jest.fn(async () => ({
  ok: true,
  status: 204,
}));
let m_src_discord_notifier_mjs_webhook = "https://discord.example/webhook";
const m_src_discord_notifier_mjs_env = m_src_discord_notifier_mjs_jest.fn(
  (_name, fallback) => m_src_discord_notifier_mjs_webhook || fallback,
);
m_src_discord_notifier_mjs_jest.unstable_mockModule("@eliware/discord-webhook", () => ({
  sendMessage: m_src_discord_notifier_mjs_sendMessage,
}));
m_src_discord_notifier_mjs_jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: m_src_discord_notifier_mjs_env,
  }))()["env"],
}));
const { default: m_src_discord_notifier_mjs_notifyConductor } =
  await import("../../src/discord-notifier/notify.mjs");
m_src_discord_notifier_mjs_afterEach(() => {
  m_src_discord_notifier_mjs_webhook = "https://discord.example/webhook";
  m_src_discord_notifier_mjs_sendMessage.mockReset().mockResolvedValue({
    ok: true,
    status: 204,
  });
});
m_src_discord_notifier_mjs_test(
  "maps a partial run warning through the public notification module",
  async () => {
    await m_src_discord_notifier_mjs_expect(
      m_src_discord_notifier_mjs_notifyConductor({
        title: "Partial run",
        description: "An optional target failed",
        status: "warning",
      }),
    ).resolves.toBe(true);
    m_src_discord_notifier_mjs_expect(
      m_src_discord_notifier_mjs_sendMessage.mock.calls[0][0].body.embeds[0].color,
    ).toBe(0xf5c451);
  },
);
