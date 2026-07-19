import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import type { Command } from "../../client";

const UNITS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  j: 86400,
};

function parseDuration(str: string): number | null {
  const match = str.match(/^(\d+)([smhj])$/i);
  if (!match) return null;
  const value = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  return value * (UNITS[unit] ?? 0) * 1000;
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("mute")
    .setDescription("Mettre en sourdine un membre (timeout)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName("utilisateur").setDescription("Membre à muter").setRequired(true))
    .addStringOption((o) =>
      o.setName("durée").setDescription("Durée (ex: 10m, 2h, 1j — max 28j)").setRequired(true),
    )
    .addStringOption((o) => o.setName("raison").setDescription("Raison").setRequired(false)),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    const target = interaction.options.getUser("utilisateur", true);
    const durationStr = interaction.options.getString("durée", true);
    const reason = interaction.options.getString("raison") ?? "Aucune raison fournie";

    const durationMs = parseDuration(durationStr);
    if (!durationMs) {
      await interaction.editReply("❌ Durée invalide. Exemples : `10m`, `2h`, `1j`");
      return;
    }

    const MAX_TIMEOUT = 28 * 24 * 60 * 60 * 1000;
    if (durationMs > MAX_TIMEOUT) {
      await interaction.editReply("❌ La durée max est de 28 jours.");
      return;
    }

    if (!interaction.guild) return;

    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!member) {
      await interaction.editReply("❌ Membre introuvable.");
      return;
    }

    await member.timeout(durationMs, `${reason} | Par ${interaction.user.tag}`);

    const embed = new EmbedBuilder()
      .setTitle("🔇 Membre muté")
      .addFields(
        { name: "Utilisateur", value: `${target.tag}`, inline: true },
        { name: "Durée", value: durationStr, inline: true },
        { name: "Modérateur", value: interaction.user.tag, inline: true },
        { name: "Raison", value: reason },
      )
      .setColor(0xffcc00)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};

export default command;
