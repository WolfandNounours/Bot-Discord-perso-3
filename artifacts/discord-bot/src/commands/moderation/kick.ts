import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Expulser un membre du serveur")
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((o) => o.setName("utilisateur").setDescription("Membre à expulser").setRequired(true))
    .addStringOption((o) => o.setName("raison").setDescription("Raison").setRequired(false)),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    const target = interaction.options.getUser("utilisateur", true);
    const reason = interaction.options.getString("raison") ?? "Aucune raison fournie";

    if (!interaction.guild) return;

    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!member) {
      await interaction.editReply("❌ Membre introuvable.");
      return;
    }
    if (!member.kickable) {
      await interaction.editReply("❌ Je ne peux pas expulser ce membre.");
      return;
    }

    await member.kick(`${reason} | Par ${interaction.user.tag}`);

    const embed = new EmbedBuilder()
      .setTitle("👢 Membre expulsé")
      .addFields(
        { name: "Utilisateur", value: `${target.tag} (${target.id})`, inline: true },
        { name: "Modérateur", value: interaction.user.tag, inline: true },
        { name: "Raison", value: reason },
      )
      .setColor(0xffa500)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};

export default command;
