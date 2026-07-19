/**
 * Run this once to register slash commands globally:
 *   pnpm --filter @workspace/discord-bot run deploy-commands
 */
import { REST, Routes } from "discord.js";
import path from "path";
import fs from "fs";
import type { Command } from "./client";

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;

if (!token || !clientId) {
  console.error("DISCORD_TOKEN and DISCORD_CLIENT_ID must be set");
  process.exit(1);
}

const commandsData: object[] = [];

function loadCommandsFromDir(dir: string) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      loadCommandsFromDir(fullPath);
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".js")) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require(fullPath) as { default?: Command; command?: Command };
      const cmd = mod.default ?? mod.command;
      if (cmd?.data) {
        commandsData.push(cmd.data.toJSON());
        console.log(`Loaded command: ${cmd.data.name}`);
      }
    }
  }
}

const commandsDir = path.join(__dirname, "commands");
loadCommandsFromDir(commandsDir);

const rest = new REST().setToken(token);

(async () => {
  console.log(`Deploying ${commandsData.length} slash commands...`);
  await rest.put(Routes.applicationCommands(clientId), { body: commandsData });
  console.log("Done! Commands registered globally.");
})();
