import type { AutocompleteInteraction } from 'discord.js';
import { describe, expect, it } from 'vitest';
import type { AppContext } from '../../src/app/context.ts';
import { nickCommandFor, nickCommandsFor } from '../../src/commands/nick.ts';
import type { NickPerson } from '../../src/db/repositories/nicknameRepository.ts';
import type { SlashCommand } from '../../src/discord/types.ts';
import {
  createFakeCommandInteraction,
  createTestContext,
  type FakeCommandOptions,
  type RecordedCall,
} from '../helpers/fakes.ts';

const setUp = (...nicknames: string[]) => {
  const context = createTestContext();
  const person = context.nicknames.addPerson(
    'guild-1',
    'julian',
    'account-1',
    'u1',
    0,
  ) as NickPerson;
  for (const nickname of nicknames) {
    context.nicknames.addNickname(person, nickname, 'u1', 0);
  }
  return { context, person };
};

const commandNamed = (name: string): SlashCommand => {
  const command = nickCommandFor(name);
  if (command === undefined) {
    throw new Error(`no command ${name}`);
  }
  return command;
};

const isPublic = (fake: { calls: readonly RecordedCall[] }) =>
  fake.calls.every(({ payload }) => {
    const { flags, allowedMentions } = payload as Record<string, unknown>;
    return flags === undefined && JSON.stringify(allowedMentions) === '{"parse":[]}';
  });

const run = async (name: string, context: AppContext, options: FakeCommandOptions = {}) => {
  const fake = createFakeCommandInteraction({ commandName: name, locale: 'en-US', ...options });
  await commandNamed(name).execute(fake.interaction, context);
  return fake;
};

describe('nick commands', () => {
  it('come in fours, and only for names that belong to them', () => {
    expect(nickCommandsFor('julian').map(({ name }) => name)).toEqual([
      'addjulian',
      'deljulian',
      'listjulian',
      'getjulian',
    ]);
    expect(nickCommandFor('valo')).toBeUndefined();
  });

  it('refuse to run outside a server or for someone unknown', async () => {
    const { context } = setUp();

    const outside = await run('getjulian', context, { guildId: null });
    const unknown = await run('getbob', context);

    expect(outside.messages()[0]).toContain('server');
    expect(unknown.messages()).toEqual(['I do not know **bob**.']);
  });

  it('/add stores a tidied nickname once', async () => {
    const { context, person } = setUp();

    const added = await run('addjulian', context, { strings: { nick: '  The   Man ' } });
    const again = await run('addjulian', context, { strings: { nick: 'the man' } });

    expect(added.messages()[0]).toContain('The Man');
    expect([isPublic(added), isPublic(again)]).toEqual([true, false]);
    expect(again.messages()[0]).toContain('already has');
    expect(context.nicknames.listNicknames(person)).toEqual(['The Man']);
  });

  it('/add refuses a blank nickname', async () => {
    const { context, person } = setUp();

    const fake = await run('addjulian', context, { strings: { nick: '   ' } });

    expect(fake.messages()).toEqual(['The nickname cannot be empty.']);
    expect(context.nicknames.listNicknames(person)).toEqual([]);
  });

  it('/del deletes a nickname and says when there is none', async () => {
    const { context, person } = setUp('Jules');

    const deleted = await run('deljulian', context, { strings: { nick: 'jules' } });
    const missing = await run('deljulian', context, { strings: { nick: 'jules' } });

    expect(deleted.messages()[0]).toContain('Deleted "Jules"');
    expect([isPublic(deleted), isPublic(missing)]).toEqual([true, false]);
    expect(missing.messages()[0]).toContain('no nickname');
    expect(context.nicknames.listNicknames(person)).toEqual([]);
  });

  it('/list shows every nickname, over several replies if need be', async () => {
    const nicknames = Array.from({ length: 60 }, (_, index) => `${index}-`.padEnd(80, 'x'));
    const { context } = setUp(...nicknames);

    const fake = await run('listjulian', context);

    const messages = fake.messages();
    expect(messages.length).toBeGreaterThan(1);
    expect(isPublic(fake)).toBe(true);
    expect(Math.max(...messages.map(({ length }) => length))).toBeLessThanOrEqual(2000);
    for (const nickname of nicknames) {
      expect(messages.join('\n')).toContain(nickname);
    }
  });

  it('/get posts the next nickname for all to see, without pinging', async () => {
    const { context, person } = setUp('@everyone', 'Jules');

    const first = await run('getjulian', context);
    const second = context.nicknames.nextNickname(person);

    expect([...first.messages(), second].toSorted()).toEqual(['@everyone', 'Jules']);
    expect(first.calls[0]?.payload).toEqual({
      content: first.messages()[0],
      allowedMentions: { parse: [] },
    });
  });

  it.each(['listjulian', 'getjulian'])('/%s says so when there are none', async (name) => {
    const fake = await run(name, setUp().context);
    expect(fake.messages()[0]).toContain('no nicknames yet');
  });

  it('/del suggests matching nicknames', async () => {
    const { context } = setUp('Jules', 'Ace');
    const suggest = async (name: string, options: FakeCommandOptions) => {
      const fake = createFakeCommandInteraction(options);
      await commandNamed(name).autocomplete?.(
        fake.interaction as unknown as AutocompleteInteraction,
        context,
      );
      return fake.autocompleteChoices();
    };

    expect(await suggest('deljulian', { focused: 'JU' })).toEqual([
      { name: 'Jules', value: 'Jules' },
    ]);
    expect(await suggest('delbob', { focused: '' })).toEqual([]);
    expect(await suggest('deljulian', { guildId: null })).toEqual([]);
  });
});
