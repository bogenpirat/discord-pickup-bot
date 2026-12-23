import { createAdminSessionRepository } from '../../src/db/repositories/adminSessionRepository.ts';
import type { AccountLookup, DiscordAccount } from '../../src/discord/accountLookup.ts';
import type { DirectoryGuildDetail, GuildDirectory } from '../../src/discord/guildDirectory.ts';
import { createNickPeople } from '../../src/discord/nickPeople.ts';
import { createLoginThrottle } from '../../src/http/admin/loginThrottle.ts';
import { adminConsoleRoutes } from '../../src/http/admin/routes.ts';
import { resolveRequest } from '../../src/http/router.ts';
import type { HttpResponse } from '../../src/http/types.ts';
import { hashPassword } from '../../src/lib/password.ts';
import { createFakeCommandClient } from './commandClient.ts';
import { createTestContext, silentLogger } from './fakes.ts';

export const BASE = 'https://e.cthia.net';
export const USERNAME = 'julian';
export const PASSWORD = 'correct horse battery staple';

export const GUILD = '111111111111111111';
export const GENERAL = '222222222222222221';
export const NEWS = '222222222222222222';
export const VALO_ROLE = '333333333333333331';
export const KINO_ROLE = '333333333333333332';

const GUILD_DETAIL: DirectoryGuildDetail = {
  id: GUILD,
  name: 'Test <Guild>',
  iconUrl: null,
  channels: [
    { id: GENERAL, name: 'general', kind: 'text' },
    { id: NEWS, name: 'news', kind: 'announcement' },
  ],
  roles: [
    { id: VALO_ROLE, name: 'Valo' },
    { id: KINO_ROLE, name: 'Kino' },
  ],
};

export const directory: GuildDirectory = {
  list: () => [GUILD_DETAIL],
  find: (guildId) => (guildId === GUILD ? GUILD_DETAIL : null),
};

/** Cheap to compute, so tests that sign in stay fast. */
export const passwordHash = await hashPassword(PASSWORD, {
  cost: 2 ** 10,
  blockSize: 8,
  parallelization: 1,
});

export interface SendOptions {
  readonly body?: Record<string, string>;
  readonly headers?: Record<string, string>;
  readonly cookie?: string | null;
  readonly origin?: string | null;
  readonly client?: string;
}

/** Two members, one of whom shares a server nickname with nobody. */
const MEMBERS: readonly DiscordAccount[] = [
  { id: '444444444444444441', username: 'juliii', displayName: 'Julian <3' },
  { id: '444444444444444442', username: 'bobby', displayName: 'Bob' },
];

export const JULIAN_ACCOUNT = '444444444444444441';
export const BOB_ACCOUNT = '444444444444444442';

/** Knows `MEMBERS` by username, calls "b" ambiguous and fails for "down". */
export const accounts: AccountLookup = {
  find: async (_guildId, query) => {
    if (query === 'down') {
      throw new Error('discord is down');
    }
    if (query === 'b') {
      return { kind: 'ambiguous', candidates: MEMBERS };
    }
    const account = MEMBERS.find(({ username }) => username === query);
    return account === undefined ? { kind: 'none' } : { kind: 'found', account };
  },
  describe: async (userId) => MEMBERS.find(({ id }) => id === userId) ?? null,
};

/** A console on an empty database, and a browser-like way to talk to it. */
export const setup = (publicBaseUrl = BASE, commandClient = createFakeCommandClient()) => {
  const context = createTestContext();
  const sessions = createAdminSessionRepository(context.db);
  let now = Date.UTC(2026, 10, 10, 12, 0);
  const routes = adminConsoleRoutes({
    db: context.db,
    settings: context.settings,
    steamWatches: context.steamWatches,
    nicknames: context.nicknames,
    people: createNickPeople(commandClient.client, context),
    accounts,
    sessions,
    directory,
    credentials: { username: USERNAME, passwordHash },
    publicBaseUrl,
    throttle: createLoginThrottle({ maxFailures: 5, windowMs: 15 * 60 * 1000, now: () => now }),
    logger: silentLogger(),
    now: () => now,
  });

  let cookie: string | null = null;

  const send = (method: string, path: string, options: SendOptions = {}): Promise<HttpResponse> => {
    const target = new URL(path, BASE);
    const sentCookie = options.cookie === undefined ? cookie : options.cookie;
    const origin = options.origin === undefined ? new URL(publicBaseUrl).origin : options.origin;
    return resolveRequest(
      {
        method,
        pathname: target.pathname,
        query: target.searchParams,
        headers: {
          ...(sentCookie === null ? {} : { cookie: sentCookie }),
          ...(method === 'POST' && origin !== null ? { origin } : {}),
          'x-forwarded-for': options.client ?? '203.0.113.9',
          ...options.headers,
        },
        body: new URLSearchParams(options.body ?? {}).toString(),
        remoteAddress: '172.18.0.2',
      },
      routes,
    );
  };

  const logIn = async (): Promise<string> => {
    const response = await send('POST', '/pickup/login', {
      body: { username: USERNAME, password: PASSWORD },
    });
    cookie = (response.headers['Set-Cookie'] ?? '').split(';')[0] ?? null;
    const page = await send('GET', '/pickup/');
    return /name="csrf" value="([^"]+)"/.exec(page.body)?.[1] ?? '';
  };

  return {
    context,
    commandClient,
    sessions,
    send,
    logIn,
    advance: (ms: number) => {
      now += ms;
    },
  };
};
