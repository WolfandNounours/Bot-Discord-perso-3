import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type ChatInputCommandInteraction,
  type ButtonInteraction,
  ComponentType,
} from "discord.js";
import type { Command } from "../../client";

const EMOJIS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("poll")
    .setDescription("Créer un sondage")
    .addStringOption((o) => o.setName("question").setDescription("Question du sondage").setRequired(true))
    .addStringOption((o) => o.setName("choix1").setDescription("Option 1").setRequired(true))
    .addStringOption((o) => o.setName("choix2").setDescription("Option 2").setRequired(true))
    .addStringOption((o) => o.setName("choix3").setDescription("Option 3"))
    .addStringOption((o) => o.setName("choix4").setDescription("Option 4"))
    .addStringOption((o) => o.setName("choix5").setDescription("Option 5"))
    .addIntegerOption((o) => o.setName("durée").setDescription("Durée en minutes (défaut: 60)").setMinValue(1).setMaxValue(1440)),

  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();

    const question = interaction.options.getString("question", true);
    const durationMin = interaction.options.getInteger("durée") ?? 60;

    const choices: string[] = [];
    for (let i = 1; i <= 5; i++) {
      const c = interaction.options.getString(`choix${i}`);
      if (c) choices.push(c);
    }

    const votes: Record<number, Set<string>> = {};
    choices.forEach((_, i) => (votes[i] = new Set()));

    const endAt = new Date(Date.now() + durationMin * 60_000);

    const buildEmbed = () =>
      new EmbedBuilder()
        .setTitle(`📊 ${question}`)
        .setDescription(
          choices
            .map((c, i) => {
              const count = votes[i].size;
              const total = Object.values(votes).reduce((a, s) => a + s.size, 0);
              const pct = total ? Math.round((count / total) * 100) : 0;
              const bar = "█".repeat(Math.floor(pct / 10)) + "░".repeat(10 - Math.floor(pct / 10));
              return `${EMOJIS[i]} **${c}**\n${bar} ${count} vote(s) (${pct}%)`;
            })
            .join("\n\n"),
        )
        .setFooter({ text: `Fin <t:${Math.floor(endAt.getTime() / 1000)}:R>` })
        .setColor(0x5865f2);

    const buildRow = () =>
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        choices.map((c, i) =>
          new ButtonBuilder()
            .setCustomId(`poll:vote:${i}`)
            .setLabel(`${EMOJIS[i]} ${c.slice(0, 60)}`)
            .setStyle(ButtonStyle.Secondary),
        ),
      );

    const msg = await interaction.editReply({ embeds: [buildEmbed()], components: [buildRow()] });

    const collector = msg.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: durationMin * 60_000,
      filter: (i) => i.customId.startsWith("poll:vote:"),
    });

    collector.on("collect", async (btnInt: ButtonInteraction) => {
      const idx = parseInt(btnInt.customId.split(":")[2]);

      // Remove existing vote
      Object.values(votes).forEach((s) => s.delete(btnInt.user.id));
      votes[idx].add(btnInt.user.id);

      await btnInt.update({ embeds: [buildEmbed()], components: [buildRow()] });
    });

    collector.on("end", async () => {
      const total = Object.values(votes).reduce((a, s) => a + s.size, 0);
      const winnerIdx = Object.entries(votes).reduce((a, [i, s]) => (s.size > votes[parseInt(a)].size ? i : a), "0");

      const finalEmbed = buildEmbed()
        .setTitle(`📊 [TERMINÉ] ${question}`)
        .setFooter({
          text: total
            ? `Gagnant : ${choices[parseInt(winnerIdx)]} (${votes[parseInt(winnerIdx)].size} votes) · ${total} votes au total`
            : "Aucun vote",
        })
        .setColor(0x888888);

      await msg.edit({ embeds: [finalEmbed], components: [] }).catch(() => null);
    });
  },
};

export default command;
