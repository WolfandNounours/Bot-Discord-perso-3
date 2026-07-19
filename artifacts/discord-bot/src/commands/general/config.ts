import {
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
} from "discord.js";
import { db, guildConfigTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { Command } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("config")
    .setDescription("Configurer le bot pour ce serveur")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName("welcome")
        .setDescription("Configurer les messages de bienvenue")
        .addChannelOption((o) => o.setName("canal").setDescription("Salon de bienvenue").setRequired(true))
        .addStringOption((o) =>
          o.setName("message").setDescription("Message ({user} = mention, {server} = nom du serveur)").setRequired(false),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName("tickets")
        .setDescription("Configurer la catégorie tickets")
        .addChannelOption((o) => o.setName("catégorie").setDescription("Catégorie pour les tickets").setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName("logs")
        .setDescription("Configurer le salon de logs")
        .addChannelOption((o) => o.setName("canal").setDescription("Salon des logs").setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName("levelup")
        .setDescription("Configurer le salon d'annonce de niveau")
        .addChannelOption((o) => o.setName("canal").setDescription("Salon (vide = salon du message)").setRequired(false)),
    )
    .addSubcommand((s) => s.setName("view").setDescription("Voir la configuration actuelle")),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) return;
    const sub = interaction.options.getSubcommand();

    const upsert = async (patch: Partial<typeof guildConfigTable.$inferInsert>) => {
      const existing = await db.select().from(guildConfigTable).where(eq(guildConfigTable.guildId, interaction.guild!.id));
      if (existing.length) {
        await db.update(guildConfigTable).set(patch).where(eq(guildConfigTable.guildId, interaction.guild!.id));
      } else {
        await db.insert(guildConfigTable).values({ guildId: interaction.guild!.id, ...patch });
      }
    };

    if (sub === "welcome") {
      await interaction.deferReply({ ephemeral: true });
      const channel = interaction.options.getChannel("canal", true);
      const message = interaction.options.getString("message") ?? null;
      await upsert({ welcomeChannelId: channel.id, welcomeMessage: message });
      await interaction.editReply(`✅ Bienvenue configuré dans <#${channel.id}>.`);
    }

    if (sub === "tickets") {
      await interaction.deferReply({ ephemeral: true });
      const cat = interaction.options.getChannel("catégorie", true);
      await upsert({ ticketCategoryId: cat.id });
      await interaction.editReply(`✅ Catégorie tickets configurée.`);
    }

    if (sub === "logs") {
      await interaction.deferReply({ ephemeral: true });
      const channel = interaction.options.getChannel("canal", true);
      await upsert({ logChannelId: channel.id });
      await interaction.editReply(`✅ Salon de logs : <#${channel.id}>.`);
    }

    if (sub === "levelup") {
      await interaction.deferReply({ ephemeral: true });
      const channel = interaction.options.getChannel("canal");
      await upsert({ levelUpChannelId: channel?.id ?? null });
      await interaction.editReply(channel ? `✅ Annonces de niveau dans <#${channel.id}>.` : "✅ Annonces de niveau dans le salon du message.");
    }

    if (sub === "view") {
      await interaction.deferReply({ ephemeral: true });
      const [config] = await db.select().from(guildConfigTable).where(eq(guildConfigTable.guildId, interaction.guild.id));

      if (!config) {
        await interaction.editReply("Aucune configuration. Utilise `/config` pour commencer.");
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle("⚙️ Configuration du serveur")
        .addFields(
          { name: "Bienvenue", value: config.welcomeChannelId ? `<#${config.welcomeChannelId}>` : "Non configuré", inline: true },
          { name: "Tickets", value: config.ticketCategoryId ? `<#${config.ticketCategoryId}>` : "Non configuré", inline: true },
          { name: "Logs", value: config.logChannelId ? `<#${config.logChannelId}>` : "Non configuré", inline: true },
          { name: "Niveau up", value: config.levelUpChannelId ? `<#${config.levelUpChannelId}>` : "Salon du message", inline: true },
        )
        .setColor(0x5865f2);

      await interaction.editReply({ embeds: [embed] });
    }
  },
};

export default command;
