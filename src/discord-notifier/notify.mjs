import { sendMessage } from "@eliware/discord-webhook";
import { default as env } from "../lib/env.mjs";
import truncateDiscord from "./truncate.mjs";
import limitDiscordFields from "./limit-fields.mjs";
const colors = { success: 0x2ecc71, failure: 0xe74c3c, warning: 0xf5c451, info: 0x3498db };
const avatarUrl = "https://glusterfs.eliware.org/assets/eliware-brand.svg";
const thumbnailUrl = "https://glusterfs.eliware.org/assets/gluster-logo-thumb.webp";
export default async function notifyConductor({
  title,
  description,
  status = "info",
  fields = [],
  report = null,
}) {
  const webhookUrls = [
    { name: "Discord", url: env("CONDUCTOR_DISCORD_WEBHOOK", env("DISCORD_WEBHOOK", "")) },
    { name: "updater", url: env("CONDUCTOR_UPDATER_WEBHOOK", "") },
  ].filter(
    ({ url }, index, destinations) =>
      url && destinations.findIndex((item) => item.url === url) === index,
  );
  if (webhookUrls.length === 0) return false;
  try {
    const embedTitle = truncateDiscord(title, 256);
    const embedDescription = truncateDiscord(description, 4096);
    const authorName = "Eliware GlusterFS Release Conductor";
    const footerText = "Certified release report · glusterfs.eliware.org";
    const embedFields = limitDiscordFields(
      [...fields, ...(report?.fields || [])],
      embedTitle.length + embedDescription.length + authorName.length + footerText.length,
    );
    const body = {
      username: "GlusterFS Conductor",
      avatar_url: avatarUrl,
      embeds: [
        {
          title: embedTitle,
          description: embedDescription,
          color: colors[status] || colors.info,
          fields: embedFields,
          ...(report?.cardUrl
            ? { image: { url: report.cardUrl }, thumbnail: { url: thumbnailUrl } }
            : {}),
          author: { name: authorName },
          footer: { text: footerText },
          timestamp: new Date().toISOString(),
        },
      ],
    };
    const results = await Promise.all(
      webhookUrls.map(async ({ name, url }) => {
        try {
          const response = await sendMessage({ url, timeoutMs: 10_000, body });
          if (!response.ok) throw new Error(`webhook returned HTTP ${response.status}`);
          return true;
        } catch (error) {
          console.warn(`[conductor] ${name} webhook notification failed: ${error.message}`);
          return false;
        }
      }),
    );
    return results.some(Boolean);
  } catch (error) {
    console.warn(`[conductor] webhook notification failed: ${error.message}`);
    return false;
  }
}
