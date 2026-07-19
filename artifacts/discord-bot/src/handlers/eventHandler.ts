import fs from "fs";
import path from "path";
import { client } from "../client";

interface EventModule {
  name: string;
  once?: boolean;
  execute: (...args: unknown[]) => Promise<void> | void;
}

export async function loadEvents() {
  const eventsPath = path.join(__dirname, "..", "events");
  if (!fs.existsSync(eventsPath)) return;

  const files = fs.readdirSync(eventsPath).filter((f) => f.endsWith(".ts") || f.endsWith(".js"));

  for (const file of files) {
    const fullPath = path.join(eventsPath, file);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(fullPath) as { default?: EventModule };
    const event = mod.default;
    if (!event?.name) continue;

    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args));
    } else {
      client.on(event.name, (...args) => event.execute(...args));
    }
  }

  console.log(`Loaded ${files.length} events`);
}
