import { SlashCommandBuilder, EmbedBuilder, type ChatInputCommandInteraction } from "discord.js";
import { getLeaderboard } from "../../lib/xp";
import type { Command } from "../../client";

const MEDALS = ["🥇", "🥈", "🥉"];

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("Classement XP du serveur")
    .addIntegerOption((o) => o.setName("top").setDescription("Nombre d'entrées (défaut 10)").setMinValue(1).setMaxValue(25)),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    if (!interaction.guild) return;

    const limit = interaction.options.getInteger("top") ?? 10;
    const users = await getLeaderboard(interaction.guild.id, limit);

    if (!users.length) {
      await interaction.editReply("Aucun utilisateur dans le classement.");
      return;
    }

    const lines = users.map((u, i) => {
      const medal = MEDALS[i] ?? `**${i + 1}.**`;
      return `${medal} <@${u.userId}> — Niv. **${u.level}** · ${u.xp} XP`;
    });

    const embed = new EmbedBuilder()
      .setTitle(`🏆 Classement XP — ${interaction.guild.name}`)
      .setDescription(lines.join("\n"))
      .setColor(0xffd700)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};

export default command;
