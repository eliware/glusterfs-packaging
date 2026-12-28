import { expect, jest, test } from "@jest/globals";
import deliverNotification from "../../src/discord-notifier/delivery.mjs";

test("trims and deduplicates the primary list and sends the same body independently", async () => {
  const values = {
    CONDUCTOR_DISCORD_WEBHOOK: " first, , first ,second ",
    DISCORD_WEBHOOK: "fallback",
  };
  const readEnv = (name, fallback) => values[name] ?? fallback;
  const body = { content: "notice" };
  const send = jest
    .fn()
    .mockRejectedValueOnce(new Error("secret URL must stay private"))
    .mockResolvedValueOnce({ ok: true, status: 204 });
  const warn = jest.fn();

  await expect(deliverNotification(body, { readEnv, send, warn })).resolves.toBe(true);
  expect(send).toHaveBeenNthCalledWith(1, { url: "first", body });
  expect(send).toHaveBeenNthCalledWith(2, { url: "second", body });
  expect(warn).toHaveBeenCalledWith("[conductor] webhook notification failed");
  expect(warn.mock.calls.flat().join(" ")).not.toContain("secret URL");
});

test("uses the fallback list only when the primary list has no entries", async () => {
  const values = {
    CONDUCTOR_DISCORD_WEBHOOK: " , \n ",
    DISCORD_WEBHOOK: " fallback, fallback , second ",
  };
  const send = jest.fn(async () => ({ ok: true, status: 204 }));
  await expect(
    deliverNotification({}, { readEnv: (name) => values[name], send, warn: jest.fn() }),
  ).resolves.toBe(true);
  expect(send.mock.calls.map(([input]) => input.url)).toEqual(["fallback", "second"]);
});

test("returns false when no destination exists or every send fails", async () => {
  const send = jest.fn().mockResolvedValue({ ok: false, status: 503 });
  const warn = jest.fn();
  await expect(
    deliverNotification({}, { readEnv: (_name, fallback) => fallback, send, warn }),
  ).resolves.toBe(false);
  expect(send).not.toHaveBeenCalled();
  await expect(
    deliverNotification(
      {},
      {
        readEnv: (name) => (name === "CONDUCTOR_DISCORD_WEBHOOK" ? "one,two" : ""),
        send,
        warn,
      },
    ),
  ).resolves.toBe(false);
  expect(send).toHaveBeenCalledTimes(2);
  expect(warn).toHaveBeenCalledTimes(2);
});
