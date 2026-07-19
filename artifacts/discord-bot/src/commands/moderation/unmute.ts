import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("Retirer le mute d'un membre")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName("utilisateur").setDescription("Membre à démuter").setRequired(true))
    .addStringOption((o) => o.setName("raison").setDescription("Raison").setRequired(false)),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    if (!interaction.guild) return;

    const target = interaction.options.getUser("utilisateur", true);
    const reason = interaction.options.getString("raison") ?? "Aucune raison fournie";

    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!member) {
      await interaction.editReply("❌ Membre introuvable.");
      return;
    }

    if (!member.isCommunicationDisabled()) {
      await interaction.editReply("❌ Ce membre n'est pas muté.");
      return;
    }

    await member.timeout(null, `${reason} | Par ${interaction.user.tag}`);

    const embed = new EmbedBuilder()
      .setTitle("🔊 Membre démuté")
      .addFields(
        { name: "Utilisateur", value: target.tag, inline: true },
        { name: "Modérateur", value: interaction.user.tag, inline: true },
      )
      .setColor(0x43b581)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};

export default command;
