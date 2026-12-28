import { sendMessage } from "@eliware/discord-webhook";
import { default as env } from "../lib/env.mjs";

export default async function deliverNotification(
  body,
  { readEnv = env, send = sendMessage, warn = console.warn } = {},
) {
  const destinations = [
    { name: "Discord", url: readEnv("CONDUCTOR_DISCORD_WEBHOOK", readEnv("DISCORD_WEBHOOK", "")) },
    { name: "updater", url: readEnv("CONDUCTOR_UPDATER_WEBHOOK", "") },
  ].filter(({ url }, index, all) => url && all.findIndex((item) => item.url === url) === index);
  if (destinations.length === 0) return false;
  const results = await Promise.all(
    destinations.map(async ({ name, url }) => {
      try {
        const response = await send({ url, timeoutMs: 10_000, body });
        if (!response.ok) throw new Error(`webhook returned HTTP ${response.status}`);
        return true;
      } catch (error) {
        warn(`[conductor] ${name} webhook notification failed: ${error.message}`);
        return false;
      }
    }),
  );
  return results.some(Boolean);
}
