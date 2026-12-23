import type { ApplicationCommandManager, Client } from 'discord.js';
import type { AppContext } from '../app/context.ts';
import { nickCommandsFor } from '../commands/nick.ts';
import { parseNickCommandName } from '../domain/nicknames/trigger.ts';
import type { SlashCommand } from './types.ts';

// Commands are created and deleted one at a time throughout. Writing a server's
// whole list would drop the bot's other commands where those live there too.

const commandsOf = (client: Client): ApplicationCommandManager => {
  if (client.application === null) {
    throw new Error('the client is not logged in yet');
  }
  return client.application.commands;
};

const create = async (
  client: Client,
  guildId: string,
  commands: readonly SlashCommand[],
): Promise<void> => {
  for (const { definition } of commands) {
    await commandsOf(client).create({ toJSON: () => definition }, guildId);
  }
};

const deleteWhere = async (
  client: Client,
  guildId: string,
  matches: (name: string) => boolean,
): Promise<void> => {
  const registered = await commandsOf(client).fetch({ guildId });
  for (const command of registered.values()) {
    if (matches(command.name)) {
      await commandsOf(client).delete(command.id, guildId);
    }
  }
};

export const unregisterNickCommands = (
  client: Client,
  guildId: string,
  trigger: string,
): Promise<void> =>
  deleteWhere(client, guildId, (name) => parseNickCommandName(name)?.trigger === trigger);

/** Registers all of a person's commands, or none: a failure takes back the rest. */
export const registerNickCommands = async (
  client: Client,
  guildId: string,
  trigger: string,
): Promise<void> => {
  try {
    await create(client, guildId, nickCommandsFor(trigger));
  } catch (error) {
    // The next start removes whatever this leaves behind.
    await unregisterNickCommands(client, guildId, trigger).catch(() => undefined);
    throw error;
  }
};

const syncGuild = async (client: Client, context: AppContext, guildId: string): Promise<void> => {
  const wanted = context.nicknames
    .listPeople(guildId)
    .flatMap(({ trigger }) => nickCommandsFor(trigger));
  const wantedNames = new Set(wanted.map(({ name }) => name));

  await deleteWhere(
    client,
    guildId,
    (name) => parseNickCommandName(name) !== null && !wantedNames.has(name),
  );

  const registered = await commandsOf(client).fetch({ guildId });
  const registeredNames = new Set(registered.map(({ name }) => name));
  await create(
    client,
    guildId,
    wanted.filter(({ name }) => !registeredNames.has(name)),
  );
};

/** Brings every server's nickname commands in line with the people stored for it. */
export const syncNickCommands = async (client: Client, context: AppContext): Promise<void> => {
  for (const guildId of client.guilds.cache.keys()) {
    try {
      await context.mutex.runExclusive(nickPeopleKey(guildId), () =>
        syncGuild(client, context, guildId),
      );
    } catch (error) {
      context.logger.error({ err: error, guildId }, 'could not sync nickname commands');
    }
  }
};

/** Mutex key that keeps a server's people and their commands from changing twice at once. */
export const nickPeopleKey = (guildId: string): string => `nick-people:${guildId}`;
