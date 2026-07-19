import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const socialFeedsTable = pgTable("social_feeds", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  guildId: text("guild_id").notNull(),
  channelId: text("channel_id").notNull(),
  platform: text("platform").notNull(), // youtube | rss | twitch
  feedUrl: text("feed_url").notNull(),
  label: text("label").notNull().default(""),
  lastItemId: text("last_item_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertSocialFeedSchema = createInsertSchema(socialFeedsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertSocialFeed = z.infer<typeof insertSocialFeedSchema>;
export type SocialFeed = typeof socialFeedsTable.$inferSelect;
