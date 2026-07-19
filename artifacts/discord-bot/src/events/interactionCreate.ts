import { type Interaction, EmbedBuilder } from "discord.js";
import { commands } from "../client";
import { enterGiveaway } from "../lib/giveawayManager";

export default {
  name: "interactionCreate",
  async execute(interaction: Interaction) {
    // Slash commands
    if (interaction.isChatInputCommand()) {
      const command = commands.get(interaction.commandName);
      if (!command) return;

      try {
        await command.execute(interaction);
      } catch (err) {
        console.error(`Error in command /${interaction.commandName}:`, err);
        const msg = { content: "❌ Une erreur est survenue.", ephemeral: true };
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(msg).catch(() => null);
        } else {
          await interaction.reply(msg).catch(() => null);
        }
      }
      return;
    }

    // Button interactions
    if (interaction.isButton()) {
      const [ns, action, id] = interaction.customId.split(":");

      if (ns === "giveaway" && action === "enter" && id) {
        await interaction.deferReply({ ephemeral: true });
        const result = await enterGiveaway(id, interaction.user.id).catch(() => null);
        if (result === "entered") {
          await interaction.editReply("🎉 Tu participes au giveaway !");
        } else if (result === "already") {
          await interaction.editReply("Tu participes déjà à ce giveaway.");
        } else {
          await interaction.editReply("❌ Erreur lors de la participation.");
        }
        return;
      }

      if (ns === "ticket" && action === "close" && id) {
        // Handled inline by the ticket command
        return;
      }
    }
  },
};
