import { SlashCommandBuilder, EmbedBuilder, type ChatInputCommandInteraction } from "discord.js";
import { getUser, xpForLevel } from "../../lib/xp";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("rank")
    .setDescription("Voir ton niveau et ton XP")
    .addUserOption((o) => o.setName("utilisateur").setDescription("Autre membre").setRequired(false)),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    if (!interaction.guild) return;

    const target = interaction.options.getUser("utilisateur") ?? interaction.user;
    const user = await getUser(interaction.guild.id, target.id);

    if (!user) {
      await interaction.editReply(`${target.username} n'a pas encore de XP.`);
      return;
    }

    const level = user.level;
    const xp = user.xp;
    const nextLevelXp = xpForLevel(level + 1);
    const currentLevelXp = xpForLevel(level);
    const progress = xp - currentLevelXp;
    const needed = nextLevelXp - currentLevelXp;
    const pct = Math.min(100, Math.floor((progress / needed) * 100));
    const bar = buildBar(pct);

    const embed = new EmbedBuilder()
      .setAuthor({ name: target.tag, iconURL: target.displayAvatarURL() })
      .setTitle("📊 Rang")
      .addFields(
        { name: "Niveau", value: `**${level}**`, inline: true },
        { name: "XP", value: `**${xp}** XP`, inline: true },
        { name: "Messages", value: `**${user.totalMessages}**`, inline: true },
        { name: `Progression vers le niveau ${level + 1}`, value: `${bar} ${pct}%\n${progress} / ${needed} XP` },
      )
      .setColor(0x5865f2)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};

function buildBar(pct: number): string {
  const filled = Math.floor(pct / 10);
  return "█".repeat(filled) + "░".repeat(10 - filled);
}

export default command;
