import {
  createAudioPlayer,
  createAudioResource,
  joinVoiceChannel,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
} from "@discordjs/voice";
import type { VoiceChannel, StageChannel } from "discord.js";
import playdl from "play-dl";

interface Track {
  title: string;
  url: string;
  requestedBy: string;
}

interface GuildQueue {
  tracks: Track[];
  player: ReturnType<typeof createAudioPlayer>;
  connection: ReturnType<typeof joinVoiceChannel>;
  volume: number;
  playing: boolean;
}

const queues = new Map<string, GuildQueue>();

export function getQueue(guildId: string): GuildQueue | undefined {
  return queues.get(guildId);
}

export async function play(
  guildId: string,
  channel: VoiceChannel | StageChannel,
  query: string,
  requestedBy: string,
): Promise<{ queued: boolean; track: Track }> {
  let queue = queues.get(guildId);

  // Resolve track info
  let track: Track;
  const isUrl = query.startsWith("http");
  if (isUrl) {
    const info = await playdl.video_info(query);
    track = { title: info.video_details.title ?? query, url: query, requestedBy };
  } else {
    const results = await playdl.search(query, { source: { youtube: "video" }, limit: 1 });
    if (!results.length) throw new Error("Aucun résultat trouvé.");
    track = { title: results[0].title ?? query, url: results[0].url, requestedBy };
  }

  if (!queue) {
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      adapterCreator: channel.guild.voiceAdapterCreator as any,
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 10_000);

    const player = createAudioPlayer();
    connection.subscribe(player);

    queue = { tracks: [track], player, connection, volume: 100, playing: false };
    queues.set(guildId, queue);

    player.on(AudioPlayerStatus.Idle, () => {
      const q = queues.get(guildId);
      if (!q) return;
      q.tracks.shift();
      if (q.tracks.length > 0) {
        void playNext(guildId);
      } else {
        q.playing = false;
      }
    });

    player.on("error", (err) => {
      console.error("Music player error:", err);
      const q = queues.get(guildId);
      if (!q) return;
      q.tracks.shift();
      if (q.tracks.length > 0) void playNext(guildId);
    });

    connection.on(VoiceConnectionStatus.Disconnected, () => {
      queues.delete(guildId);
    });

    await playNext(guildId);
    return { queued: false, track };
  } else {
    queue.tracks.push(track);
    return { queued: true, track };
  }
}

async function playNext(guildId: string) {
  const queue = queues.get(guildId);
  if (!queue || queue.tracks.length === 0) return;

  const track = queue.tracks[0];
  try {
    const stream = await playdl.stream(track.url, { quality: 2 });
    const resource = createAudioResource(stream.stream, { inputType: stream.type });
    queue.player.play(resource);
    queue.playing = true;
  } catch (err) {
    console.error("Stream error:", err);
    queue.tracks.shift();
    if (queue.tracks.length > 0) await playNext(guildId);
  }
}

export function skip(guildId: string): boolean {
  const queue = queues.get(guildId);
  if (!queue) return false;
  queue.player.stop();
  return true;
}

export function stop(guildId: string): boolean {
  const queue = queues.get(guildId);
  if (!queue) return false;
  queue.tracks = [];
  queue.player.stop();
  queue.connection.destroy();
  queues.delete(guildId);
  return true;
}

export function getQueueList(guildId: string): Track[] {
  return queues.get(guildId)?.tracks ?? [];
}

export function pause(guildId: string): boolean {
  const queue = queues.get(guildId);
  if (!queue) return false;
  return queue.player.pause();
}

export function resume(guildId: string): boolean {
  const queue = queues.get(guildId);
  if (!queue) return false;
  return queue.player.unpause();
}
