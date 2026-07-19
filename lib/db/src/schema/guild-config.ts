import { pgTable, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const guildConfigTable = pgTable("guild_config", {
  guildId: text("guild_id").primaryKey(),
  welcomeChannelId: text("welcome_channel_id"),
  welcomeMessage: text("welcome_message"),
  ticketCategoryId: text("ticket_category_id"),
  logChannelId: text("log_channel_id"),
  mutedRoleId: text("muted_role_id"),
  levelUpChannelId: text("level_up_channel_id"),
});

export const insertGuildConfigSchema = createInsertSchema(guildConfigTable);
export type InsertGuildConfig = z.infer<typeof insertGuildConfigSchema>;
export type GuildConfig = typeof guildConfigTable.$inferSelect;
