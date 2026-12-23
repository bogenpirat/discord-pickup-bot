import type { Client } from 'discord.js';
import { describe, expect, it } from 'vitest';
import {
  registerNickCommands,
  syncNickCommands,
  unregisterNickCommands,
} from '../../src/discord/nickCommandRegistrar.ts';
import { createFakeCommandClient } from '../helpers/commandClient.ts';
import { createTestContext, recordingLogger } from '../helpers/fakes.ts';

const JULIAN = ['addjulian', 'deljulian', 'listjulian', 'getjulian'];

describe('registerNickCommands', () => {
  it('registers the four commands next to the existing ones', async () => {
    const { client, names } = createFakeCommandClient({ registered: ['valo'] });

    await registerNickCommands(client, 'guild-1', 'julian');

    expect(names()).toEqual(['valo', ...JULIAN]);
  });

  it('takes back what it registered when one fails', async () => {
    const { client, names } = createFakeCommandClient({
      registered: ['valo'],
      failCreating: { name: 'listjulian', error: new Error('no') },
    });

    await expect(registerNickCommands(client, 'guild-1', 'julian')).rejects.toThrow('no');
    expect(names()).toEqual(['valo']);
  });

  it('reports the original failure even when taking back fails too', async () => {
    const { client } = createFakeCommandClient({
      failCreating: { name: 'addjulian', error: new Error('no') },
      fetchFails: true,
    });

    await expect(registerNickCommands(client, 'guild-1', 'julian')).rejects.toThrow('no');
  });

  it('refuses to work before the client is logged in', async () => {
    const client = { application: null } as unknown as Client;
    await expect(registerNickCommands(client, 'guild-1', 'julian')).rejects.toThrow('logged in');
  });
});

describe('unregisterNickCommands', () => {
  it('deletes only that person', async () => {
    const { client, names } = createFakeCommandClient({
      registered: ['valo', ...JULIAN, 'addjulianna'],
    });

    await unregisterNickCommands(client, 'guild-1', 'julian');

    expect(names()).toEqual(['valo', 'addjulianna']);
  });
});

describe('syncNickCommands', () => {
  it('creates what is missing, deletes what is stale and leaves the rest', async () => {
    const context = createTestContext();
    context.nicknames.addPerson('guild-1', 'julian', 'account-1', 'u1', 0);
    const { client, names } = createFakeCommandClient({
      registered: ['valo', 'addjulian', 'addgone', 'getgone'],
    });

    await syncNickCommands(client, context);

    expect(names()).toEqual(['valo', ...JULIAN]);
  });

  it('logs a failure instead of throwing', async () => {
    const { logger, messages } = recordingLogger();
    const context = { ...createTestContext(), logger };
    const { client } = createFakeCommandClient({ fetchFails: true, guildIds: ['g1', 'g2'] });

    await syncNickCommands(client, context);

    expect(messages('error')).toHaveLength(2);
  });
});
