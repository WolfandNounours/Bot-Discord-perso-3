import { type GuildMember, EmbedBuilder } from "discord.js";
import { db, guildConfigTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export default {
  name: "guildMemberAdd",
  async execute(member: GuildMember) {
    const [config] = await db
      .select()
      .from(guildConfigTable)
      .where(eq(guildConfigTable.guildId, member.guild.id))
      .catch(() => [null]);

    if (!config?.welcomeChannelId) return;

    const channel = member.guild.channels.cache.get(config.welcomeChannelId);
    if (!channel || !("send" in channel)) return;

    const message = config.welcomeMessage
      ? config.welcomeMessage.replace("{user}", `<@${member.id}>`).replace("{server}", member.guild.name)
      : `👋 Bienvenue <@${member.id}> sur **${member.guild.name}** !`;

    const embed = new EmbedBuilder()
      .setTitle("Nouveau membre !")
      .setDescription(message)
      .setThumbnail(member.user.displayAvatarURL())
      .setColor(0x43b581)
      .setTimestamp()
      .setFooter({ text: `Membre #${member.guild.memberCount}` });

    await (channel as { send: Function }).send({ embeds: [embed] }).catch(() => null);
  },
};
