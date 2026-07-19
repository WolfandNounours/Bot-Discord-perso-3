import type { Client } from "discord.js";

export default {
  name: "clientReady",
  once: true,
  async execute(client: Client) {
    const tag = client.user?.tag ?? "Bot";
    console.log(`✅ Connecté en tant que ${tag}`);
    console.log(`Serveurs: ${client.guilds.cache.size}`);

    client.user?.setActivity("🎮 /help", { type: 4 /* Custom */ });
  },
};
