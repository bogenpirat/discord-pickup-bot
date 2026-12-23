import { type Client, DiscordAPIError } from 'discord.js';
import { describe, expect, it } from 'vitest';
import { createAccountLookup } from '../../src/discord/accountLookup.ts';

const member = (id: string, username: string, displayName: string) => ({
  id,
  displayName,
  user: { username },
});

const JULIAN = member('444444444444444441', 'juliii', 'Julian');
const JULIANNA = member('444444444444444442', 'julian', 'Anna');
const JULE = member('444444444444444443', 'jule99', 'Julian');

const account = ({ id, displayName, user }: ReturnType<typeof member>) => ({
  id,
  username: user.username,
  displayName,
});

const apiError = (code: number) =>
  new DiscordAPIError({ code, message: 'no' }, code, 404, 'GET', 'url', {});

const lookup = (found: ReturnType<typeof member>[], fetchError = apiError(10007)) => {
  const queries: unknown[] = [];
  const members = {
    search: async (options: unknown) => {
      queries.push(options);
      return new Map(found.map((entry) => [entry.id, entry]));
    },
    fetch: async (id: string) => {
      const entry = found.find((candidate) => candidate.id === id);
      if (entry === undefined) {
        throw fetchError;
      }
      return entry;
    },
  };
  const client = {
    guilds: { cache: new Map([['g1', { members }]]) },
    users: {
      fetch: async (id: string) => {
        if (id !== JULIAN.id) {
          throw apiError(10013);
        }
        return { id, username: 'juliii', displayName: 'Jules' };
      },
    },
  } as unknown as Client;
  return { accounts: createAccountLookup(client), queries };
};

describe('accountLookup', () => {
  it('takes the only match, even when just the start was typed', async () => {
    const { accounts, queries } = lookup([JULIAN]);

    expect(await accounts.find('g1', ' @jul ')).toEqual({
      kind: 'found',
      account: account(JULIAN),
    });
    expect(queries).toEqual([{ query: 'jul', limit: 25 }]);
  });

  it('prefers an exact username, then an exact server nickname', async () => {
    const all = [JULIAN, JULIANNA, JULE];

    expect(await lookup(all).accounts.find('g1', 'Julian')).toEqual({
      kind: 'found',
      account: account(JULIANNA),
    });
    expect(await lookup(all).accounts.find('g1', 'anna')).toEqual({
      kind: 'found',
      account: account(JULIANNA),
    });
  });

  it('names the candidates when several fit equally', async () => {
    expect(await lookup([JULIAN, JULE]).accounts.find('g1', 'julian')).toEqual({
      kind: 'ambiguous',
      candidates: [account(JULIAN), account(JULE)],
    });
  });

  it.each([JULIAN.id, `<@${JULIAN.id}>`, `<@!${JULIAN.id}>`])(
    'finds a member by %s',
    async (id) => {
      expect(await lookup([JULIAN]).accounts.find('g1', id)).toEqual({
        kind: 'found',
        account: account(JULIAN),
      });
    },
  );

  it('finds nobody for a stranger, a blank or an unknown server', async () => {
    const none = { kind: 'none' };

    expect(await lookup([]).accounts.find('g1', 'nobody')).toEqual(none);
    expect(await lookup([]).accounts.find('g1', JULIAN.id)).toEqual(none);
    expect(await lookup([], apiError(10013)).accounts.find('g1', JULIAN.id)).toEqual(none);
    expect(await lookup([JULIAN]).accounts.find('g1', ' @ ')).toEqual(none);
    expect(await lookup([JULIAN]).accounts.find('g2', 'juliii')).toEqual(none);
  });

  it('passes on any other failure', async () => {
    await expect(lookup([], apiError(50001)).accounts.find('g1', JULIAN.id)).rejects.toBeInstanceOf(
      DiscordAPIError,
    );
  });

  it('describes an account, or answers null', async () => {
    const { accounts } = lookup([]);

    expect(await accounts.describe(JULIAN.id)).toEqual({
      id: JULIAN.id,
      username: 'juliii',
      displayName: 'Jules',
    });
    expect(await accounts.describe('1')).toBeNull();
  });
});
