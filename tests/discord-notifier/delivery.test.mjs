import { expect, jest, test } from "@jest/globals";
import deliverNotification from "../../src/discord-notifier/delivery.mjs";

test("deduplicates destinations and succeeds when one delivery works", async () => {
  const readEnv = (name, fallback) =>
    ({
      CONDUCTOR_DISCORD_WEBHOOK: "same",
      DISCORD_WEBHOOK: "same",
      CONDUCTOR_UPDATER_WEBHOOK: "updater",
    })[name] ?? fallback;
  const send = jest
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce({ ok: true, status: 204 });
  const warn = jest.fn();
  await expect(deliverNotification({ content: "notice" }, { readEnv, send, warn })).resolves.toBe(
    true,
  );
  expect(send).toHaveBeenCalledTimes(2);
  expect(warn).toHaveBeenCalledWith(
    "[conductor] Discord webhook notification failed: webhook returned HTTP 503",
  );
});

test("returns false for missing destinations and failed sends", async () => {
  const send = jest.fn().mockRejectedValue(new Error("network failure"));
  const warn = jest.fn();
  await expect(
    deliverNotification({}, { readEnv: (_name, fallback) => fallback, send, warn }),
  ).resolves.toBe(false);
  await expect(deliverNotification({}, { readEnv: () => "webhook", send, warn })).resolves.toBe(
    false,
  );
  expect(warn).toHaveBeenCalledWith(
    "[conductor] Discord webhook notification failed: network failure",
  );
});
