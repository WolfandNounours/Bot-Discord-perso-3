import {
  type Client,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type TextChannel,
} from "discord.js";
import { db, giveawaysTable, giveawayEntriesTable } from "@workspace/db";
import { eq, and, lte } from "drizzle-orm";

export async function createGiveaway(
  client: Client,
  guildId: string,
  channelId: string,
  prize: string,
  winnersCount: number,
  hostId: string,
  durationMs: number,
): Promise<string> {
  const endAt = new Date(Date.now() + durationMs);

  const [giveaway] = await db
    .insert(giveawaysTable)
    .values({ guildId, channelId, prize, winnersCount, hostId, endAt })
    .returning();

  const embed = buildGiveawayEmbed(giveaway.prize, giveaway.winnersCount, giveaway.endAt, hostId, 0);
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`giveaway:enter:${giveaway.id}`).setLabel("🎉 Participer").setStyle(ButtonStyle.Primary),
  );

  const channel = await client.channels.fetch(channelId).catch(() => null) as TextChannel | null;
  if (!channel) throw new Error("Channel introuvable");

  const message = await channel.send({ embeds: [embed], components: [row] });

  await db.update(giveawaysTable).set({ messageId: message.id }).where(eq(giveawaysTable.id, giveaway.id));

  return giveaway.id;
}

export async function enterGiveaway(giveawayId: string, userId: string): Promise<"entered" | "already"> {
  const existing = await db
    .select()
    .from(giveawayEntriesTable)
    .where(and(eq(giveawayEntriesTable.giveawayId, giveawayId), eq(giveawayEntriesTable.userId, userId)));

  if (existing.length > 0) return "already";

  await db.insert(giveawayEntriesTable).values({ giveawayId, userId });
  return "entered";
}

export function buildGiveawayEmbed(
  prize: string,
  winners: number,
  endAt: Date,
  hostId: string,
  entries: number,
) {
  return new EmbedBuilder()
    .setTitle("🎁 GIVEAWAY")
    .setDescription(`**Lot :** ${prize}`)
    .addFields(
      { name: "Gagnants", value: `${winners}`, inline: true },
      { name: "Participants", value: `${entries}`, inline: true },
      { name: "Organisateur", value: `<@${hostId}>`, inline: true },
      { name: "Fin", value: `<t:${Math.floor(endAt.getTime() / 1000)}:R>` },
    )
    .setColor(0xffd700)
    .setFooter({ text: "Clique sur le bouton pour participer !" });
}

export async function endGiveaway(client: Client, giveawayId: string) {
  const [giveaway] = await db.select().from(giveawaysTable).where(eq(giveawaysTable.id, giveawayId));
  if (!giveaway || giveaway.ended) return;

  const entries = await db.select().from(giveawayEntriesTable).where(eq(giveawayEntriesTable.giveawayId, giveawayId));

  const winners: string[] = [];
  const pool = [...entries.map((e) => e.userId)];
  for (let i = 0; i < Math.min(giveaway.winnersCount, pool.length); i++) {
    const idx = Math.floor(Math.random() * pool.length);
    winners.push(pool.splice(idx, 1)[0]);
  }

  await db.update(giveawaysTable).set({ ended: true, winnerIds: winners }).where(eq(giveawaysTable.id, giveawayId));

  const channel = await client.channels.fetch(giveaway.channelId).catch(() => null) as TextChannel | null;
  if (!channel) return;

  if (giveaway.messageId) {
    const msg = await channel.messages.fetch(giveaway.messageId).catch(() => null);
    if (msg) {
      const embed = new EmbedBuilder()
        .setTitle("🎁 GIVEAWAY TERMINÉ")
        .setDescription(`**Lot :** ${giveaway.prize}`)
        .addFields({ name: "Gagnants", value: winners.length ? winners.map((w) => `<@${w}>`).join(", ") : "Aucun participant" })
        .setColor(0x888888);
      await msg.edit({ embeds: [embed], components: [] }).catch(() => null);
    }
  }

  if (winners.length) {
    await channel.send(`🎉 Félicitations ${winners.map((w) => `<@${w}>`).join(", ")} ! Vous avez gagné **${giveaway.prize}** !`);
  } else {
    await channel.send("Aucun participant — pas de gagnant pour ce giveaway.");
  }
}

export function startGiveawayScheduler(client: Client) {
  setInterval(async () => {
    try {
      const due = await db
        .select()
        .from(giveawaysTable)
        .where(and(eq(giveawaysTable.ended, false), lte(giveawaysTable.endAt, new Date())));

      for (const g of due) {
        await endGiveaway(client, g.id);
      }
    } catch (err) {
      console.error("Giveaway scheduler error:", err);
    }
  }, 15_000);
}
