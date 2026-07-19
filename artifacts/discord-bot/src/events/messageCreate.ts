import { type Message, EmbedBuilder } from "discord.js";
import { handleMessageXp } from "../lib/xp";
import { db, guildConfigTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export default {
  name: "messageCreate",
  async execute(message: Message) {
    if (message.author.bot || !message.guild) return;

    const result = await handleMessageXp(message.guild.id, message.author.id).catch(() => null);

    if (result?.leveledUp) {
      // Get level-up channel from config
      const [config] = await db
        .select()
        .from(guildConfigTable)
        .where(eq(guildConfigTable.guildId, message.guild.id))
        .catch(() => [null]);

      const targetChannelId = config?.levelUpChannelId ?? message.channel.id;
      const channel = message.guild.channels.cache.get(targetChannelId) ?? message.channel;

      const embed = new EmbedBuilder()
        .setDescription(`🎉 <@${message.author.id}> est passé au **niveau ${result.newLevel}** !`)
        .setColor(0x7289da);

      if ("send" in message.channel) {
        await (message.channel as { send: typeof message.channel.send }).send({ embeds: [embed] }).catch(() => null);
      }
    }
  },
};
