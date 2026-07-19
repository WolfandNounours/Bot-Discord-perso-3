import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import { db, warningsTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Avertir un membre")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName("utilisateur").setDescription("Membre à avertir").setRequired(true))
    .addStringOption((o) => o.setName("raison").setDescription("Raison de l'avertissement").setRequired(true)),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    if (!interaction.guild) return;

    const target = interaction.options.getUser("utilisateur", true);
    const reason = interaction.options.getString("raison", true);

    await db.insert(warningsTable).values({
      guildId: interaction.guild.id,
      userId: target.id,
      moderatorId: interaction.user.id,
      reason,
    });

    const [{ value: total }] = await db
      .select({ value: count() })
      .from(warningsTable)
      .where(and(eq(warningsTable.guildId, interaction.guild.id), eq(warningsTable.userId, target.id)));

    const embed = new EmbedBuilder()
      .setTitle("⚠️ Avertissement")
      .addFields(
        { name: "Utilisateur", value: `${target.tag}`, inline: true },
        { name: "Avertissements total", value: `${total}`, inline: true },
        { name: "Modérateur", value: interaction.user.tag, inline: true },
        { name: "Raison", value: reason },
      )
      .setColor(0xffaa00)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });

    // DM the user
    await target.send({ embeds: [embed] }).catch(() => null);
  },
};

export default command;
