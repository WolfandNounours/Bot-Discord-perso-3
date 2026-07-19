import { pgTable, text, integer, timestamp, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const guildUsersTable = pgTable(
  "guild_users",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    xp: integer("xp").notNull().default(0),
    level: integer("level").notNull().default(0),
    totalMessages: integer("total_messages").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [unique().on(t.guildId, t.userId)],
);

export const insertGuildUserSchema = createInsertSchema(guildUsersTable).omit({
  id: true,
  updatedAt: true,
});
export type InsertGuildUser = z.infer<typeof insertGuildUserSchema>;
export type GuildUser = typeof guildUsersTable.$inferSelect;
