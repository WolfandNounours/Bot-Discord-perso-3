import {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
  type TextChannel,
  type ButtonInteraction,
} from "discord.js";
import { db, ticketsTable, guildConfigTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import type { Command } from "../../client";
import { client } from "../../client";

const command: Command = {
  data: new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("Gestion des tickets support")
    .addSubcommand((s) =>
      s
        .setName("créer")
        .setDescription("Ouvrir un ticket de support")
        .addStringOption((o) => o.setName("sujet").setDescription("Sujet de votre demande").setRequired(false)),
    )
    .addSubcommand((s) =>
      s
        .setName("fermer")
        .setDescription("Fermer ce ticket")
        .addStringOption((o) => o.setName("raison").setDescription("Raison de fermeture").setRequired(false)),
    )
    .addSubcommand((s) =>
      s.setName("liste").setDescription("Voir les tickets ouverts"),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) return;
    const sub = interaction.options.getSubcommand();

    if (sub === "créer") {
      await interaction.deferReply({ ephemeral: true });
      const subject = interaction.options.getString("sujet") ?? "Support";

      // Check for existing open ticket
      const [existing] = await db
        .select()
        .from(ticketsTable)
        .where(
          and(
            eq(ticketsTable.guildId, interaction.guild.id),
            eq(ticketsTable.userId, interaction.user.id),
            eq(ticketsTable.status, "open"),
          ),
        );

      if (existing) {
        await interaction.editReply(`❌ Tu as déjà un ticket ouvert : <#${existing.channelId}>`);
        return;
      }

      const [config] = await db.select().from(guildConfigTable).where(eq(guildConfigTable.guildId, interaction.guild.id)).catch(() => [null]);

      const channel = await interaction.guild.channels.create({
        name: `ticket-${interaction.user.username}`,
        type: ChannelType.GuildText,
        parent: config?.ticketCategoryId ?? undefined,
        permissionOverwrites: [
          { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
          { id: interaction.guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
        ],
      });

      await db.insert(ticketsTable).values({
        guildId: interaction.guild.id,
        channelId: channel.id,
        userId: interaction.user.id,
        subject,
        status: "open",
      });

      const embed = new EmbedBuilder()
        .setTitle(`🎫 Ticket — ${subject}`)
        .setDescription(`Bonjour <@${interaction.user.id}> !\nUn modérateur va te répondre bientôt.\n\nClique sur **Fermer** pour fermer ce ticket.`)
        .setColor(0x5865f2)
        .setTimestamp();

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`ticket:close:${channel.id}`).setLabel("🔒 Fermer le ticket").setStyle(ButtonStyle.Danger),
      );

      await channel.send({ embeds: [embed], components: [row] });
      await interaction.editReply(`✅ Ticket créé : <#${channel.id}>`);

      // Handle button close
      const collector = channel.createMessageComponentCollector({ filter: (i) => i.customId === `ticket:close:${channel.id}` });
      collector.on("collect", async (btnInt: ButtonInteraction) => {
        if (!btnInt.memberPermissions?.has(PermissionFlagsBits.ManageChannels) && btnInt.user.id !== interaction.user.id) {
          await btnInt.reply({ content: "❌ Tu n'as pas la permission de fermer ce ticket.", ephemeral: true });
          return;
        }
        await db.update(ticketsTable).set({ status: "closed", closedBy: btnInt.user.id, closedAt: new Date() }).where(eq(ticketsTable.channelId, channel.id));
        await btnInt.reply("🔒 Ticket fermé. Suppression dans 5s...");
        setTimeout(() => channel.delete().catch(() => null), 5000);
      });
    }

    if (sub === "fermer") {
      await interaction.deferReply();
      const reason = interaction.options.getString("raison") ?? "Aucune raison";
      const channelId = interaction.channel?.id;
      if (!channelId) return;

      const [ticket] = await db.select().from(ticketsTable).where(and(eq(ticketsTable.channelId, channelId), eq(ticketsTable.status, "open")));

      if (!ticket) {
        await interaction.editReply("❌ Ce salon n'est pas un ticket ouvert.");
        return;
      }

      if (ticket.userId !== interaction.user.id && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
        await interaction.editReply("❌ Tu n'as pas la permission de fermer ce ticket.");
        return;
      }

      await db.update(ticketsTable).set({ status: "closed", closedBy: interaction.user.id, closedAt: new Date() }).where(eq(ticketsTable.channelId, channelId));
      await interaction.editReply(`🔒 Ticket fermé par ${interaction.user.tag}. Raison : ${reason}\nSuppression dans 5s...`);
      setTimeout(() => interaction.channel?.delete().catch(() => null), 5000);
    }

    if (sub === "liste") {
      await interaction.deferReply({ ephemeral: true });
      const tickets = await db.select().from(ticketsTable).where(and(eq(ticketsTable.guildId, interaction.guild.id), eq(ticketsTable.status, "open")));

      if (!tickets.length) {
        await interaction.editReply("✅ Aucun ticket ouvert.");
        return;
      }

      const embed = new EmbedBuilder()
        .setTitle("🎫 Tickets ouverts")
        .setDescription(tickets.map((t) => `<#${t.channelId}> — <@${t.userId}> — *${t.subject}*`).join("\n"))
        .setColor(0x5865f2);

      await interaction.editReply({ embeds: [embed] });
    }
  },
};

export default command;
