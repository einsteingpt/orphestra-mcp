#!/usr/bin/env node
/**
 * Register the `/orphestra` Discord Slash Command (`quote`, `intake`, `split`, `markers`).
 * Usage:
 *   DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... node register-commands.mjs [--guild GUILD_ID]
 */

const appId = process.env.DISCORD_APP_ID || '';
const botToken = process.env.DISCORD_BOT_TOKEN || '';
const guildIdx = process.argv.indexOf('--guild');
const guildId = guildIdx >= 0 ? process.argv[guildIdx + 1] : '';

if (!appId || !botToken) {
  console.error('Set DISCORD_APP_ID and DISCORD_BOT_TOKEN environment variables.');
  process.exit(1);
}

const command = {
  name: 'orphestra',
  description: 'Orphestra music quotes, stem intakes, 100% splits & DAW markers',
  options: [
    {
      type: 1,
      name: 'quote',
      description: 'Create an interactive Music CPQ quote link',
      options: [
        { type: 3, name: 'title', description: 'Track or project title', required: true },
        { type: 10, name: 'fee_usd', description: 'Fee in USD', required: false },
        { type: 3, name: 'client', description: 'Client name', required: false },
        { type: 3, name: 'studio', description: 'Studio name', required: false },
      ],
    },
    {
      type: 1,
      name: 'intake',
      description: 'Create a Stage-0 24-bit stem intake + Ed25519 deal memo',
      options: [
        { type: 3, name: 'title', description: 'Track or project title', required: true },
        { type: 10, name: 'fee_usd', description: 'Quoted fee USD', required: false },
        { type: 3, name: 'client', description: 'Client name', required: false },
        { type: 3, name: 'studio', description: 'Studio name', required: false },
      ],
    },
    {
      type: 1,
      name: 'split',
      description: 'Validate 100.00% (10,000 bps) songwriter splits',
      options: [
        { type: 3, name: 'title', description: 'Song title', required: true },
        { type: 3, name: 'splits', description: 'e.g. "Alice 50, Bob 50"', required: true },
      ],
    },
    {
      type: 1,
      name: 'markers',
      description: 'Get MIDI/REAPER/Pro Tools marker download links for a room',
      options: [
        { type: 3, name: 'room_id', description: 'Room ID (deliv_...) or URL', required: true },
      ],
    },
  ],
};

const url = guildId
  ? `https://discord.com/api/v10/applications/${encodeURIComponent(appId)}/guilds/${encodeURIComponent(guildId)}/commands`
  : `https://discord.com/api/v10/applications/${encodeURIComponent(appId)}/commands`;

const resp = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Authorization: `Bot ${botToken}`,
  },
  body: JSON.stringify(command),
});
const text = await resp.text();
if (!resp.ok) {
  console.error(`Discord API error (${resp.status}): ${text}`);
  process.exit(1);
}
console.log(`Registered /orphestra command (${resp.status}): ${text}`);
