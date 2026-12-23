import { type AutocompleteInteraction, DiscordAPIError } from 'discord.js';
import { describe, expect, it } from 'vitest';
import type { AppContext } from '../../src/app/context.ts';
import { nickPersonCommand } from '../../src/commands/nickPerson.ts';
import { createFakeCommandClient } from '../helpers/commandClient.ts';
import {
  createFakeCommandInteraction,
  createTestContext,
  type FakeCommandOptions,
} from '../helpers/fakes.ts';

const JULIAN = ['addjulian', 'deljulian', 'listjulian', 'getjulian'];

const run = async (context: AppContext, options: FakeCommandOptions) => {
  const fake = createFakeCommandInteraction({
    locale: 'en-US',
    manageGuild: true,
    users: { user: { id: 'account-1' } },
    ...options,
  });
  await nickPersonCommand.execute(fake.interaction, context);
  return fake.messages().at(-1);
};

const triggers = (context: AppContext) =>
  context.nicknames.listPeople('guild-1').map(({ trigger }) => trigger);

describe('/nick-person', () => {
  it('sets a person up along with their commands', async () => {
    const context = createTestContext();
    const { client, names } = createFakeCommandClient();

    const reply = await run(context, { client, subcommand: 'add', strings: { name: '!Julian' } });

    expect(reply).toContain('**julian** is set up');
    expect(triggers(context)).toEqual(['julian']);
    expect(names()).toEqual(JULIAN);
    expect(context.nicknames.findPerson('guild-1', 'julian')?.userId).toBe('account-1');
  });

  it('refuses a person twice, and names that cannot be a command', async () => {
    const context = createTestContext();
    const { client } = createFakeCommandClient();
    const add = (name: string) => run(context, { client, subcommand: 'add', strings: { name } });

    await add('julian');

    expect(await add('julian')).toContain('already exists');
    expect(await add('two words')).toContain('does not work as a name');
    expect(triggers(context)).toEqual(['julian']);
  });

  it.each([
    [30032, 'only 100 commands'],
    [50001, 'could not register'],
  ])('stores nobody when Discord refuses with code %i', async (code, expected) => {
    const context = createTestContext();
    const error = new DiscordAPIError({ code, message: 'no' }, code, 400, 'POST', 'url', {});
    const { client, names } = createFakeCommandClient({
      failCreating: { name: 'getjulian', error },
    });

    const reply = await run(context, { client, subcommand: 'add', strings: { name: 'julian' } });

    expect(reply).toContain(expected);
    expect(triggers(context)).toEqual([]);
    expect(names()).toEqual([]);
  });

  it('requires an account when setting someone up', () => {
    const { options } = nickPersonCommand.definition as {
      options: { name: string; options?: { name: string; required?: boolean }[] }[];
    };
    const add = options.find(({ name }) => name === 'add');
    expect(add?.options?.find(({ name }) => name === 'user')?.required).toBe(true);
  });

  it('changes the account of an existing person', async () => {
    const context = createTestContext();
    context.nicknames.addPerson('guild-1', 'julian', 'account-1', 'u1', 0);
    const link = (name: string) =>
      run(context, {
        subcommand: 'account',
        strings: { name },
        users: { user: { id: 'account-2' } },
      });

    expect(await link('julian')).toContain('<@account-2>');
    expect(context.nicknames.findPerson('guild-1', 'julian')?.userId).toBe('account-2');
    expect(await link('bob')).toContain('do not know');
  });

  it('removes a person along with their commands', async () => {
    const context = createTestContext();
    context.nicknames.addPerson('guild-1', 'julian', 'account-1', 'u1', 0);
    const { client, names } = createFakeCommandClient({ registered: ['valo', ...JULIAN] });
    const remove = () =>
      run(context, { client, subcommand: 'remove', strings: { name: 'julian' } });

    expect(await remove()).toContain('are deleted');
    expect(triggers(context)).toEqual([]);
    expect(names()).toEqual(['valo']);
    expect(await remove()).toContain('do not know');
  });

  it('removes a person even when their commands cannot be deleted', async () => {
    const context = createTestContext();
    context.nicknames.addPerson('guild-1', 'julian', 'account-1', 'u1', 0);
    const { client } = createFakeCommandClient({ fetchFails: true });

    const reply = await run(context, { client, subcommand: 'remove', strings: { name: 'julian' } });

    expect(reply).toContain('are deleted');
    expect(triggers(context)).toEqual([]);
  });

  it('lists everyone with the size of their list', async () => {
    const context = createTestContext();
    expect(await run(context, { subcommand: 'list' })).toContain('Nobody');

    context.nicknames.addPerson('guild-1', 'julian', 'account-1', 'u1', 0);
    expect(await run(context, { subcommand: 'list' })).toBe(
      '- **julian** · <@account-1> · 0 nicknames',
    );
  });

  it('is limited to config access within a server', async () => {
    const context = createTestContext();
    const add = { subcommand: 'add', strings: { name: 'julian' } };

    expect(await run(context, { ...add, manageGuild: false })).toContain('Manage Server');
    expect(await run(context, { ...add, subcommand: 'account', manageGuild: false })).toContain(
      'Manage Server',
    );
    expect(await run(context, { ...add, guildId: null })).toContain('server');
    expect(triggers(context)).toEqual([]);
  });

  it('suggests the people of this server', async () => {
    const context = createTestContext();
    context.nicknames.addPerson('guild-1', 'julian', 'account-1', 'u1', 0);
    context.nicknames.addPerson('guild-1', 'bob', 'account-1', 'u1', 0);
    const suggest = async (options: FakeCommandOptions) => {
      const fake = createFakeCommandInteraction(options);
      await nickPersonCommand.autocomplete?.(
        fake.interaction as unknown as AutocompleteInteraction,
        context,
      );
      return fake.autocompleteChoices();
    };

    expect(await suggest({ focused: 'JU' })).toEqual([{ name: 'julian', value: 'julian' }]);
    expect(await suggest({ guildId: null })).toEqual([]);
  });
});
