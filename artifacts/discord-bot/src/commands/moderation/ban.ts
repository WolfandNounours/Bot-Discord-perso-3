import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Bannir un membre du serveur")
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName("utilisateur").setDescription("Membre à bannir").setRequired(true))
    .addStringOption((o) => o.setName("raison").setDescription("Raison du ban").setRequired(false))
    .addIntegerOption((o) =>
      o.setName("jours").setDescription("Messages à supprimer (jours)").setMinValue(0).setMaxValue(7).setRequired(false),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();

    const target = interaction.options.getUser("utilisateur", true);
    const reason = interaction.options.getString("raison") ?? "Aucune raison fournie";
    const days = interaction.options.getInteger("jours") ?? 0;

    if (!interaction.guild) return;

    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (member && !member.bannable) {
      await interaction.editReply("❌ Je ne peux pas bannir ce membre.");
      return;
    }

    await interaction.guild.members.ban(target.id, {
      reason: `${reason} | Par ${interaction.user.tag}`,
      deleteMessageSeconds: days * 86400,
    });

    const embed = new EmbedBuilder()
      .setTitle("🔨 Membre banni")
      .addFields(
        { name: "Utilisateur", value: `${target.tag} (${target.id})`, inline: true },
        { name: "Modérateur", value: interaction.user.tag, inline: true },
        { name: "Raison", value: reason },
      )
      .setColor(0xff4444)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};

export default command;
