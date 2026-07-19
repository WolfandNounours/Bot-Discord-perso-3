import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import { db, warningsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("warns")
    .setDescription("Voir les avertissements d'un membre")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName("utilisateur").setDescription("Membre").setRequired(true)),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply({ ephemeral: true });
    if (!interaction.guild) return;

    const target = interaction.options.getUser("utilisateur", true);

    const warnings = await db
      .select()
      .from(warningsTable)
      .where(and(eq(warningsTable.guildId, interaction.guild.id), eq(warningsTable.userId, target.id)))
      .orderBy(desc(warningsTable.createdAt))
      .limit(10);

    if (!warnings.length) {
      await interaction.editReply(`✅ **${target.tag}** n'a aucun avertissement.`);
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle(`⚠️ Avertissements — ${target.tag}`)
      .setDescription(
        warnings
          .map((w, i) => `**${i + 1}.** ${w.reason} — <@${w.moderatorId}> · <t:${Math.floor(w.createdAt.getTime() / 1000)}:d>`)
          .join("\n"),
      )
      .setColor(0xffaa00);

    await interaction.editReply({ embeds: [embed] });
  },
};

export default command;
