import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import { createGiveaway, endGiveaway } from "../../lib/giveawayManager";
import { db, giveawaysTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import type { Command } from "../../client";
import { client } from "../../client";

const UNITS: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, j: 86_400_000 };

function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)([smhj])$/i);
  if (!match) return null;
  return parseInt(match[1]) * (UNITS[match[2].toLowerCase()] ?? 0);
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("giveaway")
    .setDescription("Gestion des giveaways")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName("créer")
        .setDescription("Lancer un giveaway")
        .addStringOption((o) => o.setName("lot").setDescription("Ce qui sera gagné").setRequired(true))
        .addStringOption((o) => o.setName("durée").setDescription("Durée (ex: 10m, 2h, 1j)").setRequired(true))
        .addIntegerOption((o) => o.setName("gagnants").setDescription("Nombre de gagnants").setMinValue(1).setMaxValue(20)),
    )
    .addSubcommand((s) =>
      s.setName("terminer").setDescription("Terminer un giveaway maintenant").addStringOption((o) => o.setName("id").setDescription("ID du giveaway").setRequired(true)),
    )
    .addSubcommand((s) => s.setName("liste").setDescription("Voir les giveaways actifs")),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) return;
    const sub = interaction.options.getSubcommand();

    if (sub === "créer") {
      await interaction.deferReply({ ephemeral: true });
      const prize = interaction.options.getString("lot", true);
      const durationStr = interaction.options.getString("durée", true);
      const winners = interaction.options.getInteger("gagnants") ?? 1;

      const durationMs = parseDuration(durationStr);
      if (!durationMs) {
        await interaction.editReply("❌ Durée invalide. Ex: `30m`, `2h`, `1j`");
        return;
      }

      await createGiveaway(client, interaction.guild.id, interaction.channel!.id, prize, winners, interaction.user.id, durationMs);
      await interaction.editReply("✅ Giveaway lancé !");
    }

    if (sub === "terminer") {
      await interaction.deferReply({ ephemeral: true });
      const id = interaction.options.getString("id", true);
      const [g] = await db.select().from(giveawaysTable).where(and(eq(giveawaysTable.id, id), eq(giveawaysTable.guildId, interaction.guild.id)));

      if (!g) {
        await interaction.editReply("❌ Giveaway introuvable.");
        return;
      }
      await endGiveaway(client, id);
      await interaction.editReply("✅ Giveaway terminé.");
    }

    if (sub === "liste") {
      await interaction.deferReply({ ephemeral: true });
      const list = await db.select().from(giveawaysTable).where(and(eq(giveawaysTable.guildId, interaction.guild.id), eq(giveawaysTable.ended, false)));

      if (!list.length) {
        await interaction.editReply("Aucun giveaway actif.");
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle("🎁 Giveaways actifs")
        .setDescription(list.map((g) => `**${g.prize}** — <#${g.channelId}> — Fin <t:${Math.floor(g.endAt.getTime() / 1000)}:R> — ID: \`${g.id}\``).join("\n"))
        .setColor(0xffd700);

      await interaction.editReply({ embeds: [embed] });
    }
  },
};

export default command;
