import type { Client } from 'discord.js';

export interface FakeCommandClientOptions {
  /** Command names already registered in the server. */
  readonly registered?: readonly string[];
  readonly guildIds?: readonly string[];
  /** Thrown when a command of this name is created. */
  readonly failCreating?: { readonly name: string; readonly error: Error };
  readonly fetchFails?: boolean;
}

export interface FakeCommandClient {
  readonly client: Client;
  /** Names registered right now, in the order they were created. */
  readonly names: () => string[];
}

/** A client whose application commands live in memory, for one server at a time. */
export const createFakeCommandClient = (
  options: FakeCommandClientOptions = {},
): FakeCommandClient => {
  const byId = new Map((options.registered ?? []).map((name) => [`id-${name}`, { name }]));

  const commands = {
    create: async (command: { toJSON(): { name: string } }) => {
      const { name } = command.toJSON();
      if (options.failCreating?.name === name) {
        throw options.failCreating.error;
      }
      byId.set(`id-${name}`, { name });
    },
    fetch: async () => {
      if (options.fetchFails === true) {
        throw new Error('cannot fetch');
      }
      const entries = [...byId].map(([id, { name }]) => ({ id, name }));
      return Object.assign(new Map(entries.map((entry) => [entry.id, entry])), {
        map: <T>(read: (entry: { id: string; name: string }) => T) => entries.map(read),
      });
    },
    delete: async (id: string) => {
      byId.delete(id);
    },
  };

  return {
    client: {
      application: { commands },
      guilds: { cache: new Map((options.guildIds ?? ['guild-1']).map((id) => [id, {}])) },
    } as unknown as Client,
    names: () => [...byId.values()].map(({ name }) => name),
  };
};
