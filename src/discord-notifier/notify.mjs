import deliverNotification from "./delivery.mjs";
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
  try {
    if (status === "failure") {
      if (process.env.CONDUCTOR_SERVICE_CHILD === "1") return false;
      title = ["Conductor dry-run failed", "Conductor wet-run failed"].includes(title)
        ? title
        : "Conductor failure";
      description = "Check the private conductor logs.";
      fields = fields
        .filter(({ name, value }) => name === "Run" && /^\d{1,20}$/.test(value))
        .slice(0, 1);
      report = null;
    }
    const embedTitle = truncateDiscord(title, 256);
    const embedDescription = truncateDiscord(description, 4096);
    const authorName = "eliware GlusterFS Release Conductor";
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
    return await deliverNotification(body);
  } catch (error) {
    console.warn(`[conductor] webhook notification failed: ${error.message}`);
    return false;
  }
}
