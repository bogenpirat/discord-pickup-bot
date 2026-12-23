import { DiscordAPIError } from 'discord.js';
import { describe, expect, it } from 'vitest';
import type { NickPerson } from '../../../src/db/repositories/nicknameRepository.ts';
import { createFakeCommandClient } from '../../helpers/commandClient.ts';
import { BASE, BOB_ACCOUNT, GUILD, JULIAN_ACCOUNT, setup } from '../../helpers/console.ts';

const TAB = `/pickup/guilds/${GUILD}/nicknames`;
const OTHER_GUILD = '999999999999999999';

/** A signed-in console, with !julian already set up. */
const start = async (commandClient = createFakeCommandClient()) => {
  const harness = setup(BASE, commandClient);
  const { context } = harness;
  const csrf = await harness.logIn();
  const julian = context.nicknames.addPerson(GUILD, 'julian', JULIAN_ACCOUNT, 'u1', 0);

  const person = () => context.nicknames.findPerson(GUILD, 'julian');
  return {
    ...harness,
    julian: julian as NickPerson,
    person,
    nicknames: () => context.nicknames.listNicknames(julian as NickPerson),
    post: (path: string, body: Record<string, string> = {}) =>
      harness.send('POST', `${TAB}${path}`, { body: { csrf, ...body } }),
    page: async (query = '') => (await harness.send('GET', `${TAB}${query}`)).body,
  };
};

describe('the nicknames tab', () => {
  it('is marked as the current tab and links back to the settings', async () => {
    const { page } = await start();

    expect(await page()).toContain(
      `<a href="/pickup/guilds/${GUILD}">Einstellungen</a><a href="${TAB}" aria-current="page">Spitznamen</a>`,
    );
  });

  it('shows everyone with their account and nicknames, escaped', async () => {
    const { page, context, julian } = await start();
    context.nicknames.addNickname(julian, '<b>Jules</b>', 'u1', 0);
    context.nicknames.addPerson(GUILD, 'stranger', '5', 'u1', 0);
    context.nicknames.addPerson(OTHER_GUILD, 'elsewhere', '6', 'u1', 0);

    const body = await page();

    expect(body).toContain('!julian');
    expect(body).toContain('Julian &lt;3 (@juliii)');
    expect(body).toContain('&lt;b&gt;Jules&lt;/b&gt;');
    expect(body).not.toContain('<b>Jules');
    expect(body).toContain('Unbekannter Account (5)');
    expect(body).not.toContain('elsewhere');
  });

  it('points out a person without an account', async () => {
    const { page, context } = await start();
    context.db.exec('UPDATE nick_people SET user_id = NULL');

    const body = await page();

    expect(body).toContain('Kein Account verknüpft');
    expect(body).toContain('<details open><summary>Account ändern');
  });

  it('says so when nobody is set up, in english too', async () => {
    const { send, logIn } = setup();
    await logIn();

    const response = await send('GET', TAB, { headers: { 'accept-language': 'en' } });

    expect(response.body).toContain('Nobody has been set up yet.');
  });

  it.each(['/people', '/people/1/account'])('is where opening %s leads', async (path) => {
    const { send } = await start();
    expect((await send('GET', `${TAB}${path}`)).headers['Location']).toBe(TAB);
  });

  it('ignores a made-up notice', async () => {
    const { page } = await start();
    expect(await page('?done=<script>')).not.toContain('class="flash');
  });
});

describe('adding a person', () => {
  it('stores them, registers their commands and returns to them', async () => {
    const { post, page, context, commandClient } = await start();

    const response = await post('/people', { name: '!Bob', account: 'bobby' });

    const bob = context.nicknames.findPerson(GUILD, 'bob');
    expect(bob?.userId).toBe(BOB_ACCOUNT);
    expect(response.status).toBe(303);
    expect(response.headers['Location']).toBe(`${TAB}?done=personAdded#person-${bob?.id}`);
    expect(commandClient.names()).toEqual(['addbob', 'delbob', 'listbob', 'getbob']);
    expect(await page('?done=personAdded')).toContain('Person angelegt.');
  });

  it.each([
    ['two words', 'bobby', 'new-name', 'Als Name gehen nur'],
    ['julian', 'bobby', 'new-name', 'Diese Person gibt es schon.'],
    ['bob', 'nobody', 'new-account', 'Auf dem Server gibt es niemanden'],
    ['bob', 'b', 'new-account', '@juliii, @bobby'],
    ['bob', 'down', 'new-account', 'Discord antwortet gerade nicht'],
  ])(
    'refuses %j with account %j, keeping what was typed',
    async (name, account, field, message) => {
      const { post, context } = await start();

      const response = await post('/people', { name, account });

      expect(response.status).toBe(400);
      expect(response.body).toContain(message);
      expect(response.body).toContain(`id="${field}-error"`);
      expect(response.body).toContain(`value="${name}"`);
      expect(response.body).toContain(`value="${account}"`);
      expect(context.nicknames.listPeople(GUILD)).toHaveLength(1);
    },
  );

  it.each([
    [30032, 'nur 100 Befehle'],
    [50001, 'nicht bei Discord anlegen'],
  ])('stores nobody when Discord refuses with code %i', async (code, message) => {
    const error = new DiscordAPIError({ code, message: 'no' }, code, 400, 'POST', 'url', {});
    const { post, context } = await start(
      createFakeCommandClient({ failCreating: { name: 'addbob', error } }),
    );

    const response = await post('/people', { name: 'bob', account: 'bobby' });

    expect(response.status).toBe(400);
    expect(response.body).toContain(message);
    expect(context.nicknames.findPerson(GUILD, 'bob')).toBeUndefined();
  });

  it('refuses a form without fields', async () => {
    const { post } = await start();
    expect((await post('/people')).status).toBe(400);
  });
});

describe('changing a person', () => {
  it('links another account', async () => {
    const { post, julian, person } = await start();

    const response = await post(`/people/${julian.id}/account`, { account: 'bobby' });

    expect(response.headers['Location']).toBe(`${TAB}?done=accountLinked#person-${julian.id}`);
    expect(person()?.userId).toBe(BOB_ACCOUNT);
  });

  it('keeps the account when the new one cannot be found', async () => {
    const { post, julian, person } = await start();

    const response = await post(`/people/${julian.id}/account`, { account: 'nobody' });
    const blank = await post(`/people/${julian.id}/account`);

    expect(response.status).toBe(400);
    expect(response.body).toContain(`id="account-${julian.id}-error"`);
    expect(response.body).toContain('<details open><summary>Account ändern');
    expect(blank.status).toBe(400);
    expect(person()?.userId).toBe(JULIAN_ACCOUNT);
  });

  it('adds a nickname that comes up next to the others', async () => {
    const { post, julian, nicknames, context } = await start();

    const response = await post(`/people/${julian.id}/nicknames`, { nickname: '  The   Man ' });

    expect(response.headers['Location']).toBe(`${TAB}?done=nicknameAdded#person-${julian.id}`);
    expect(nicknames()).toEqual(['The Man']);
    expect(context.nicknames.nextNickname(julian)).toBe('The Man');
  });

  it('refuses a nickname that is blank, too long or taken', async () => {
    const { post, julian, nicknames } = await start();
    const add = (nickname: string) => post(`/people/${julian.id}/nicknames`, { nickname });
    await add('Jules');

    expect((await add('JULES')).body).toContain('Diesen Spitznamen hat die Person schon.');
    expect((await add(' ')).body).toContain('1 bis 80 Zeichen');
    expect((await add('x'.repeat(81))).status).toBe(400);
    expect((await post(`/people/${julian.id}/nicknames`)).status).toBe(400);
    expect(nicknames()).toEqual(['Jules']);
  });

  it('removes a nickname, and shrugs at one already gone', async () => {
    const { post, julian, nicknames } = await start();
    await post(`/people/${julian.id}/nicknames`, { nickname: 'Jules' });
    const remove = (body: Record<string, string>) =>
      post(`/people/${julian.id}/nicknames/remove`, body);

    const response = await remove({ nickname: 'Jules' });

    expect(response.headers['Location']).toBe(`${TAB}?done=nicknameRemoved#person-${julian.id}`);
    expect(nicknames()).toEqual([]);
    expect((await remove({ nickname: 'Jules' })).status).toBe(303);
    expect((await remove({})).status).toBe(303);
  });

  it('deletes a person along with their commands', async () => {
    const { post, julian, person, commandClient } = await start(
      createFakeCommandClient({ registered: ['valo', 'addjulian', 'getjulian'] }),
    );

    const response = await post(`/people/${julian.id}/remove`);

    expect(response.headers['Location']).toBe(`${TAB}?done=personRemoved`);
    expect(person()).toBeUndefined();
    expect(commandClient.names()).toEqual(['valo']);
  });

  it('refuses to touch someone who is gone or from another server', async () => {
    const { post, context } = await start();
    const other = context.nicknames.addPerson(OTHER_GUILD, 'eve', '6', 'u1', 0);

    for (const id of [4711, other?.id]) {
      const response = await post(`/people/${id}/remove`);
      expect(response.status).toBe(400);
      expect(response.body).toContain('Diese Person gibt es nicht mehr.');
    }
    expect(context.nicknames.listPeople(OTHER_GUILD)).toHaveLength(1);
  });
});

describe('who may use the nicknames tab', () => {
  const paths = ['/people', '/people/1/account', '/people/1/remove', '/people/1/nicknames'];

  it('sends a visitor without a session to log in', async () => {
    const { send } = setup();

    for (const [method, path] of [['GET', ''], ...paths.map((path) => ['POST', path])] as const) {
      const response = await send(method as string, `${TAB}${path}`);
      expect(response.headers['Location']).toBe('/pickup/login');
    }
  });

  it.each([...paths, '/people/1/nicknames/remove'])(
    'refuses a post to %s that is forged or from another site',
    async (path) => {
      const { send, post, person } = await start();

      expect((await post(path, { csrf: 'forged' })).status).toBe(403);
      const crossSite = await send('POST', `${TAB}${path}`, { origin: 'https://evil.example' });
      expect(crossSite.status).toBe(403);
      expect(person()).toBeDefined();
    },
  );

  it('answers 404 for a server the bot is not in', async () => {
    const { send } = await start();
    expect((await send('GET', `/pickup/guilds/${OTHER_GUILD}/nicknames`)).status).toBe(404);
  });
});
