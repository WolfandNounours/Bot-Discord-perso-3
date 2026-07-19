import { type Client, type TextChannel, EmbedBuilder } from "discord.js";
import { db, socialFeedsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const CHECK_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

interface RssItem {
  id: string;
  title: string;
  link: string;
  published: string;
  author?: string;
  thumbnail?: string;
}

async function fetchRss(url: string): Promise<RssItem[]> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return [];
    const text = await res.text();
    return parseRss(text);
  } catch {
    return [];
  }
}

function parseRss(xml: string): RssItem[] {
  const items: RssItem[] = [];

  // Atom feed (YouTube uses this)
  const atomEntries = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g);
  for (const match of atomEntries) {
    const block = match[1];
    const id = extractTag(block, "yt:videoId") ?? extractTag(block, "id") ?? "";
    const title = extractTag(block, "title") ?? "Sans titre";
    const link = extractAttr(block, "link", "href") ?? extractTag(block, "link") ?? "";
    const published = extractTag(block, "published") ?? "";
    const author = extractTag(block, "name") ?? undefined;
    const thumbnail =
      extractAttr(block, "media:thumbnail", "url") ??
      extractAttr(block, "media:thumbnail", "url") ??
      undefined;
    items.push({ id, title, link, published, author, thumbnail });
  }

  if (items.length) return items;

  // RSS 2.0
  const rssItems = xml.matchAll(/<item>([\s\S]*?)<\/item>/g);
  for (const match of rssItems) {
    const block = match[1];
    const id = extractTag(block, "guid") ?? extractTag(block, "link") ?? "";
    const title = extractTag(block, "title") ?? "Sans titre";
    const link = extractTag(block, "link") ?? "";
    const published = extractTag(block, "pubDate") ?? "";
    const author = extractTag(block, "author") ?? extractTag(block, "dc:creator") ?? undefined;
    items.push({ id, title, link, published, author });
  }

  return items;
}

function extractTag(xml: string, tag: string): string | undefined {
  const m = xml.match(new RegExp(`<${tag}(?:[^>]*)><!\\[CDATA\\[(.*?)\\]\\]><\\/${tag}>|<${tag}(?:[^>]*)>(.*?)<\\/${tag}>`, "s"));
  return m ? (m[1] ?? m[2])?.trim() : undefined;
}

function extractAttr(xml: string, tag: string, attr: string): string | undefined {
  const m = xml.match(new RegExp(`<${tag}[^>]*${attr}="([^"]*)"`, "s"));
  return m ? m[1] : undefined;
}

async function checkFeed(client: Client, feed: typeof socialFeedsTable.$inferSelect) {
  const items = await fetchRss(feed.feedUrl);
  if (!items.length) return;

  const latest = items[0];
  if (!latest.id || latest.id === feed.lastItemId) return;

  // Update last item id
  await db.update(socialFeedsTable).set({ lastItemId: latest.id }).where(eq(socialFeedsTable.id, feed.id));

  // Skip on first run (just record the ID, don't notify)
  if (!feed.lastItemId) return;

  const channel = await client.channels.fetch(feed.channelId).catch(() => null) as TextChannel | null;
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setTitle(latest.title)
    .setURL(latest.link || null)
    .setDescription(`Nouvelle publication sur **${feed.label || feed.platform}**`)
    .setColor(feed.platform === "youtube" ? 0xff0000 : 0x1da1f2)
    .setTimestamp(latest.published ? new Date(latest.published) : undefined);

  if (latest.thumbnail) embed.setThumbnail(latest.thumbnail);
  if (latest.author) embed.setFooter({ text: latest.author });

  await channel.send({ embeds: [embed] });
}

export function startSocialNotifier(client: Client) {
  const run = async () => {
    try {
      const feeds = await db.select().from(socialFeedsTable);
      for (const feed of feeds) {
        await checkFeed(client, feed).catch((err) => console.error(`Feed error (${feed.feedUrl}):`, err));
      }
    } catch (err) {
      console.error("Social notifier error:", err);
    }
  };

  void run();
  setInterval(run, CHECK_INTERVAL_MS);
}
