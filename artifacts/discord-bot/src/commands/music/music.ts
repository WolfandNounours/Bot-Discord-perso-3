import {
  SlashCommandBuilder,
  EmbedBuilder,
  type ChatInputCommandInteraction,
  type GuildMember,
  ChannelType,
} from "discord.js";
import * as Player from "../../lib/musicPlayer";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("music")
    .setDescription("Commandes musicales")
    .addSubcommand((s) =>
      s
        .setName("play")
        .setDescription("Jouer une chanson ou une URL YouTube")
        .addStringOption((o) => o.setName("query").setDescription("Titre ou URL").setRequired(true)),
    )
    .addSubcommand((s) => s.setName("skip").setDescription("Passer à la chanson suivante"))
    .addSubcommand((s) => s.setName("stop").setDescription("Arrêter la musique et quitter"))
    .addSubcommand((s) => s.setName("pause").setDescription("Mettre en pause"))
    .addSubcommand((s) => s.setName("resume").setDescription("Reprendre la lecture"))
    .addSubcommand((s) => s.setName("queue").setDescription("Voir la file d'attente")),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) return;
    const sub = interaction.options.getSubcommand();

    if (sub === "play") {
      await interaction.deferReply();
      const query = interaction.options.getString("query", true);
      const member = interaction.member as GuildMember;
      const voiceChannel = member.voice.channel;

      if (!voiceChannel || (voiceChannel.type !== ChannelType.GuildVoice && voiceChannel.type !== ChannelType.GuildStageVoice)) {
        await interaction.editReply("❌ Tu dois être dans un salon vocal.");
        return;
      }

      try {
        const { queued, track } = await Player.play(interaction.guild.id, voiceChannel, query, interaction.user.tag);

        const embed = new EmbedBuilder()
          .setDescription(queued ? `📋 Ajouté à la file : **${track.title}**` : `▶️ Lecture : **${track.title}**`)
          .setColor(0x1ed760);

        await interaction.editReply({ embeds: [embed] });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Erreur inconnue";
        await interaction.editReply(`❌ ${msg}`);
      }
    }

    if (sub === "skip") {
      await interaction.deferReply();
      const ok = Player.skip(interaction.guild.id);
      await interaction.editReply(ok ? "⏭️ Chanson passée." : "❌ Aucune musique en cours.");
    }

    if (sub === "stop") {
      await interaction.deferReply();
      const ok = Player.stop(interaction.guild.id);
      await interaction.editReply(ok ? "⏹️ Musique arrêtée." : "❌ Aucune musique en cours.");
    }

    if (sub === "pause") {
      await interaction.deferReply();
      const ok = Player.pause(interaction.guild.id);
      await interaction.editReply(ok ? "⏸️ Musique en pause." : "❌ Aucune musique en cours.");
    }

    if (sub === "resume") {
      await interaction.deferReply();
      const ok = Player.resume(interaction.guild.id);
      await interaction.editReply(ok ? "▶️ Lecture reprise." : "❌ Aucune musique en cours.");
    }

    if (sub === "queue") {
      await interaction.deferReply();
      const queue = Player.getQueueList(interaction.guild.id);

      if (!queue.length) {
        await interaction.editReply("La file d'attente est vide.");
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle("🎵 File d'attente")
        .setDescription(
          queue
            .slice(0, 15)
            .map((t, i) => `${i === 0 ? "▶️" : `${i + 1}.`} **${t.title}** — *${t.requestedBy}*`)
            .join("\n"),
        )
        .setColor(0x1ed760)
        .setFooter({ text: `${queue.length} chanson(s) au total` });

      await interaction.editReply({ embeds: [embed] });
    }
  },
};

export default command;
