import { REST, type RESTGetAPIApplicationGuildCommandsResult, Routes } from 'discord.js';
import { COMMANDS } from '../app/registries.ts';
import { nickCommandFor } from '../commands/nick.ts';
import { loadEnv } from '../config/env.ts';
import { createLogger } from '../logger.ts';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL, env.NODE_ENV !== 'production');
const rest = new REST().setToken(env.DISCORD_TOKEN);

const route =
  env.DISCORD_DEV_GUILD_ID === undefined
    ? Routes.applicationCommands(env.DISCORD_APP_ID)
    : Routes.applicationGuildCommands(env.DISCORD_APP_ID, env.DISCORD_DEV_GUILD_ID);

// Writing a server's list replaces it whole, which would take the nickname
// commands the running bot registered there with it. They are carried over.
const nickCommands =
  env.DISCORD_DEV_GUILD_ID === undefined
    ? []
    : ((await rest.get(route)) as RESTGetAPIApplicationGuildCommandsResult).flatMap(
        ({ name }) => nickCommandFor(name) ?? [],
      );
const body = [...COMMANDS, ...nickCommands].map((command) => command.definition);

await rest.put(route, { body });

logger.info(
  { count: body.length, scope: env.DISCORD_DEV_GUILD_ID ?? 'global' },
  'registered application commands',
);
