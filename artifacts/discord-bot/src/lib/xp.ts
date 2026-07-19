import { db, guildUsersTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

/** XP needed to reach a given level */
export function xpForLevel(level: number): number {
  return 100 * level * level + 50 * level;
}

/** Level for a given total XP */
export function levelFromXp(xp: number): number {
  let level = 0;
  while (xp >= xpForLevel(level + 1)) level++;
  return level;
}

const XP_PER_MESSAGE = 15;
const XP_COOLDOWN_MS = 60_000; // 1 min
const cooldowns = new Map<string, number>();

export async function handleMessageXp(
  guildId: string,
  userId: string,
): Promise<{ leveledUp: boolean; newLevel: number } | null> {
  const key = `${guildId}:${userId}`;
  const now = Date.now();
  if (cooldowns.has(key) && now - cooldowns.get(key)! < XP_COOLDOWN_MS) {
    return null;
  }
  cooldowns.set(key, now);

  const [existing] = await db
    .select()
    .from(guildUsersTable)
    .where(and(eq(guildUsersTable.guildId, guildId), eq(guildUsersTable.userId, userId)));

  const currentXp = (existing?.xp ?? 0) + XP_PER_MESSAGE;
  const currentLevel = existing?.level ?? 0;
  const newLevel = levelFromXp(currentXp);
  const leveledUp = newLevel > currentLevel;

  if (existing) {
    await db
      .update(guildUsersTable)
      .set({ xp: currentXp, level: newLevel, totalMessages: (existing.totalMessages ?? 0) + 1 })
      .where(eq(guildUsersTable.id, existing.id));
  } else {
    await db.insert(guildUsersTable).values({
      guildId,
      userId,
      xp: currentXp,
      level: newLevel,
      totalMessages: 1,
    });
  }

  return { leveledUp, newLevel };
}

export async function getUser(guildId: string, userId: string) {
  const [user] = await db
    .select()
    .from(guildUsersTable)
    .where(and(eq(guildUsersTable.guildId, guildId), eq(guildUsersTable.userId, userId)));
  return user ?? null;
}

export async function getLeaderboard(guildId: string, limit = 10) {
  return db
    .select()
    .from(guildUsersTable)
    .where(eq(guildUsersTable.guildId, guildId))
    .orderBy(desc(guildUsersTable.xp))
    .limit(limit);
}
