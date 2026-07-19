import { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, type ChatInputCommandInteraction } from "discord.js";
import { db, socialFeedsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("notify")
    .setDescription("Notifications réseaux sociaux")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName("add")
        .setDescription("Ajouter un flux RSS / YouTube")
        .addStringOption((o) =>
          o
            .setName("platform")
            .setDescription("Plateforme")
            .addChoices(
              { name: "YouTube", value: "youtube" },
              { name: "RSS", value: "rss" },
              { name: "Twitch", value: "twitch" },
            )
            .setRequired(true),
        )
        .addStringOption((o) => o.setName("url").setDescription("URL du flux RSS / chaîne YouTube").setRequired(true))
        .addStringOption((o) => o.setName("label").setDescription("Nom affiché").setRequired(true))
        .addChannelOption((o) => o.setName("canal").setDescription("Salon pour les notifications").setRequired(false)),
    )
    .addSubcommand((s) => s.setName("list").setDescription("Voir les flux configurés"))
    .addSubcommand((s) =>
      s
        .setName("remove")
        .setDescription("Supprimer un flux")
        .addStringOption((o) => o.setName("id").setDescription("ID du flux").setRequired(true)),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) return;
    const sub = interaction.options.getSubcommand();

    if (sub === "add") {
      await interaction.deferReply({ ephemeral: true });
      const platform = interaction.options.getString("platform", true);
      const rawUrl = interaction.options.getString("url", true);
      const label = interaction.options.getString("label", true);
      const channel = interaction.options.getChannel("canal") ?? interaction.channel;

      // Auto-convert YouTube channel URL to RSS feed
      let feedUrl = rawUrl;
      const ytChannelId = rawUrl.match(/(?:youtube\.com\/(?:channel\/|@))([\w-]+)/)?.[1];
      if (platform === "youtube" && ytChannelId) {
        // Try channel ID pattern
        const isId = /^UC[\w-]{22}$/.test(ytChannelId);
        if (isId) {
          feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${ytChannelId}`;
        } else {
          feedUrl = `https://www.youtube.com/feeds/videos.xml?user=${ytChannelId}`;
        }
      }

      await db.insert(socialFeedsTable).values({
        guildId: interaction.guild.id,
        channelId: channel!.id,
        platform,
        feedUrl,
        label,
        lastItemId: null,
      });

      await interaction.editReply(`✅ Flux **${label}** ajouté. Les nouvelles publications seront envoyées dans <#${channel!.id}>.`);
    }

    if (sub === "list") {
      await interaction.deferReply({ ephemeral: true });
      const feeds = await db.select().from(socialFeedsTable).where(eq(socialFeedsTable.guildId, interaction.guild.id));

      if (!feeds.length) {
        await interaction.editReply("Aucun flux configuré.");
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle("📡 Flux de notifications")
        .setDescription(
          feeds
            .map((f) => `**${f.label}** (${f.platform}) — <#${f.channelId}>\n\`${f.id}\``)
            .join("\n\n"),
        )
        .setColor(0x5865f2);

      await interaction.editReply({ embeds: [embed] });
    }

    if (sub === "remove") {
      await interaction.deferReply({ ephemeral: true });
      const id = interaction.options.getString("id", true);

      const [feed] = await db
        .select()
        .from(socialFeedsTable)
        .where(and(eq(socialFeedsTable.id, id), eq(socialFeedsTable.guildId, interaction.guild.id)));

      if (!feed) {
        await interaction.editReply("❌ Flux introuvable.");
        return;
      }

      await db.delete(socialFeedsTable).where(eq(socialFeedsTable.id, id));
      await interaction.editReply(`✅ Flux **${feed.label}** supprimé.`);
    }
  },
};

export default command;
