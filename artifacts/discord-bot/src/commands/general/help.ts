import { SlashCommandBuilder, EmbedBuilder, type ChatInputCommandInteraction } from "discord.js";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Voir toutes les commandes disponibles"),

  async execute(interaction: ChatInputCommandInteraction) {
    const embed = new EmbedBuilder()
      .setTitle("📖 Commandes disponibles")
      .setColor(0x5865f2)
      .addFields(
        {
          name: "🛡️ Modération",
          value: [
            "`/ban` — Bannir un membre",
            "`/kick` — Expulser un membre",
            "`/mute` — Muter un membre (timeout)",
            "`/unmute` — Démuter un membre",
            "`/warn` — Avertir un membre",
            "`/warns` — Voir les avertissements",
          ].join("\n"),
        },
        {
          name: "🎫 Tickets",
          value: [
            "`/ticket créer` — Ouvrir un ticket",
            "`/ticket fermer` — Fermer un ticket",
            "`/ticket liste` — Voir les tickets ouverts",
          ].join("\n"),
        },
        {
          name: "📊 Niveaux & XP",
          value: ["`/rank` — Voir ton niveau", "`/leaderboard` — Classement du serveur"].join("\n"),
        },
        {
          name: "🎁 Giveaways",
          value: [
            "`/giveaway créer` — Lancer un giveaway",
            "`/giveaway terminer` — Terminer un giveaway",
            "`/giveaway liste` — Voir les giveaways actifs",
          ].join("\n"),
        },
        {
          name: "🎵 Musique",
          value: [
            "`/music play` — Jouer une chanson",
            "`/music skip` — Passer",
            "`/music stop` — Arrêter",
            "`/music pause` — Pause",
            "`/music resume` — Reprendre",
            "`/music queue` — File d'attente",
          ].join("\n"),
        },
        {
          name: "📝 Sondages",
          value: ["`/poll` — Créer un sondage avec jusqu'à 5 choix"].join("\n"),
        },
        {
          name: "📡 Réseaux sociaux",
          value: [
            "`/notify add` — Ajouter un flux RSS/YouTube",
            "`/notify list` — Voir les flux",
            "`/notify remove` — Supprimer un flux",
          ].join("\n"),
        },
        {
          name: "⚙️ Configuration",
          value: ["`/config` — Configurer le bot (bienvenue, tickets, logs...)"].join("\n"),
        },
      )
      .setFooter({ text: "Bot Discord • /help" })
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });
  },
};

export default command;
