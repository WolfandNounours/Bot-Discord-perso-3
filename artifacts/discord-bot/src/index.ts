import { client } from "./client";
import { loadCommands } from "./handlers/commandHandler";
import { loadEvents } from "./handlers/eventHandler";
import { startGiveawayScheduler } from "./lib/giveawayManager";
import { startSocialNotifier } from "./lib/socialNotifier";

async function main() {
  const token = process.env.DISCORD_TOKEN;
  if (!token) throw new Error("DISCORD_TOKEN is not set");

  await loadCommands();
  await loadEvents();

  client.once("ready", () => {
    startGiveawayScheduler(client);
    startSocialNotifier(client);
  });

  await client.login(token);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
