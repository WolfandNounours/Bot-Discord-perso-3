import fs from "fs";
import path from "path";
import { commands } from "../client";
import type { Command } from "../client";

export async function loadCommands() {
  const commandsPath = path.join(__dirname, "..", "commands");
  loadDir(commandsPath);
  console.log(`Loaded ${commands.size} commands`);
}

function loadDir(dir: string) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      loadDir(fullPath);
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".js")) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const mod = require(fullPath) as { default?: Command };
        const cmd = mod.default;
        if (cmd?.data && typeof cmd.execute === "function") {
          commands.set(cmd.data.name, cmd);
        }
      } catch (err) {
        console.error(`Failed to load command at ${fullPath}:`, err);
      }
    }
  }
}
