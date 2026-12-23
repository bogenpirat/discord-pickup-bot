import {
  DiscordAPIError,
  GuildPremiumTier,
  HTTPError,
  type Message,
  type MessageCreateOptions,
  MessageFlags,
  MessageFlagsBitField,
  MessageType,
} from 'discord.js';
import { describe, expect, it } from 'vitest';
import type { NickPerson } from '../../src/db/repositories/nicknameRepository.ts';
import { createNicknameListener } from '../../src/discord/nicknameListener.ts';
import { createTestContext, recordingLogger } from '../helpers/fakes.ts';

const MEBIBYTE = 1024 * 1024;

interface Scenario {
  readonly message?: Readonly<Record<string, unknown>>;
  readonly attachments?: readonly { name: string; size: number; description?: string }[];
  readonly tier?: GuildPremiumTier;
  /** Errors thrown by consecutive sends; undefined lets that one through. */
  readonly sendErrors?: (Error | undefined)[];
  readonly deleteFails?: boolean;
  readonly downloadStatus?: number;
  /** Clears everyone's account, as for people set up before accounts were linked. */
  readonly unlinked?: boolean;
}

const tooLarge = () =>
  new DiscordAPIError({ code: 40005, message: 'too large' }, 40005, 413, 'POST', 'url', {});

const relay = async (content: string, scenario: Scenario = {}) => {
  const { logger, messages } = recordingLogger();
  const context = { ...createTestContext(), logger };
  for (const [trigger, nickname] of [
    ['julian', 'Jules'],
    ['bob', 'Bobby'],
  ] as const) {
    const person = context.nicknames.addPerson(
      'guild-1',
      trigger,
      `${trigger}-id`,
      'u1',
      0,
    ) as NickPerson;
    context.nicknames.addNickname(person, nickname, 'u1', 0);
  }

  context.nicknames.addPerson('guild-1', 'nameless', 'nameless-id', 'u1', 0);
  if (scenario.unlinked === true) {
    context.db.exec('UPDATE nick_people SET user_id = NULL');
  }

  const events: string[] = [];
  const attempts: MessageCreateOptions[] = [];
  const sendErrors = [...(scenario.sendErrors ?? [])];

  const message = {
    id: 'original',
    guildId: 'guild-1',
    channelId: 'channel-1',
    content,
    type: MessageType.Default,
    author: { id: 'a1', bot: false },
    inGuild: () => true,
    guild: {
      premiumTier: scenario.tier ?? GuildPremiumTier.None,
    },
    attachments: new Map(
      (scenario.attachments ?? []).map((file, index) => [
        String(index),
        { id: String(index), url: `https://cdn.test/${file.name}`, description: null, ...file },
      ]),
    ),
    stickers: new Map(),
    flags: new MessageFlagsBitField(),
    mentions: { users: new Map(), repliedUser: null },
    reference: null,
    channel: {
      send: async (payload: MessageCreateOptions) => {
        attempts.push(payload);
        const error = sendErrors.shift();
        if (error !== undefined) {
          throw error;
        }
        events.push('send');
        return {
          id: 'copy',
          delete: async () => {
            events.push('delete copy');
          },
        };
      },
    },
    delete: async () => {
      if (scenario.deleteFails === true) {
        throw new Error('missing permission');
      }
      events.push('delete original');
    },
    ...scenario.message,
  } as unknown as Message;

  const fetchFile = (async (url: string) =>
    new Response(`bytes of ${url}`, {
      status: scenario.downloadStatus ?? 200,
    })) as unknown as typeof fetch;

  await createNicknameListener(context, fetchFile)(message);

  return { events, attempts, sent: attempts.at(-1), messages };
};

describe('createNicknameListener', () => {
  it('reposts the message with nicknames, then deletes the original', async () => {
    const { events, sent } = await relay("hey !julian and !bob, what's up !julian");

    expect(sent?.content).toBe(
      "<@a1>: hey Jules and Bobby, what's up Jules <@julian-id> <@bob-id>",
    );
    expect(events).toEqual(['send', 'delete original']);
  });

  it.each([
    ['a bot', { author: { id: 'b', bot: true } }],
    ['a direct message', { inGuild: () => false }],
    ['a system message', { type: MessageType.UserJoin }],
  ])('ignores %s', async (_label, message) => {
    expect((await relay('hey !julian', { message })).events).toEqual([]);
  });

  it.each(['hey julian', 'wow!', '!nobody'])('leaves %j alone', async (content) => {
    expect((await relay(content)).events).toEqual([]);
  });

  it('links the author without pinging them', async () => {
    const { sent } = await relay('!julian');
    expect(sent?.content).toBe('<@a1>: Jules <@julian-id>');
    expect(sent?.allowedMentions?.users).toEqual(['julian-id']);
  });

  it('pings nobody whose trigger was left standing', async () => {
    const { sent } = await relay('!nameless !bob');
    expect(sent?.content).toBe('<@a1>: !nameless Bobby <@bob-id>');
    expect(sent?.allowedMentions?.users).toEqual(['bob-id']);
  });

  it('adds no ping for a person without an account', async () => {
    const { sent } = await relay('!julian', { unlinked: true });
    expect(sent?.content).toBe('<@a1>: Jules');
    expect(sent?.allowedMentions?.users).toEqual([]);
  });

  it('allows an account only once that the original mentioned already', async () => {
    const { sent } = await relay('<@julian-id> !julian', {
      message: { mentions: { users: new Map([['julian-id', {}]]), repliedUser: null } },
    });
    expect(sent?.allowedMentions?.users).toEqual(['julian-id']);
  });

  it('pings only the person and the users the original mentioned', async () => {
    const { sent } = await relay('@everyone <@7> !julian', {
      message: { mentions: { users: new Map([['7', {}]]), repliedUser: null } },
    });
    expect(sent?.allowedMentions).toEqual({
      parse: [],
      users: ['7', 'julian-id'],
      repliedUser: false,
    });
  });

  it.each([
    [true, new Map([['9', {}]])],
    [false, new Map()],
  ])('stays a reply, pinging as the original did (%s)', async (repliedUser, users) => {
    const { sent } = await relay('!julian', {
      message: {
        type: MessageType.Reply,
        reference: { messageId: 'parent' },
        mentions: { users, repliedUser: { id: '9' } },
      },
    });

    expect(sent?.reply).toEqual({ messageReference: 'parent', failIfNotExists: false });
    expect(sent?.allowedMentions?.repliedUser).toBe(repliedUser);
  });

  it('copies stickers and the silent flag', async () => {
    const { sent } = await relay('!julian', {
      message: {
        stickers: new Map([['s1', {}]]),
        flags: new MessageFlagsBitField([
          MessageFlags.SuppressNotifications,
          MessageFlags.HasThread,
        ]),
      },
    });
    expect(sent?.stickers).toEqual(['s1']);
    expect(sent?.flags).toEqual([MessageFlags.SuppressNotifications]);
  });

  it('uploads the files again, alt text included', async () => {
    const { sent } = await relay('!julian', {
      attachments: [
        { name: 'SPOILER_cat.png', size: 10, description: 'a cat' },
        { name: 'b.txt', size: 10 },
      ],
    });
    expect(sent?.files).toEqual([
      {
        attachment: Buffer.from('bytes of https://cdn.test/SPOILER_cat.png'),
        name: 'SPOILER_cat.png',
        description: 'a cat',
      },
      { attachment: Buffer.from('bytes of https://cdn.test/b.txt'), name: 'b.txt' },
    ]);
  });

  it.each([
    [GuildPremiumTier.None, 10],
    [GuildPremiumTier.Tier1, 10],
    [GuildPremiumTier.Tier2, 50],
    [GuildPremiumTier.Tier3, 100],
  ])('at boost tier %i drops files over %i MiB', async (tier, limit) => {
    const { sent, events, messages } = await relay('!julian', {
      tier,
      attachments: [
        { name: 'fits', size: limit * MEBIBYTE },
        { name: 'big', size: limit * MEBIBYTE + 1 },
      ],
    });

    expect(sent?.files).toHaveLength(1);
    expect(events).toEqual(['send', 'delete original']);
    expect(messages('warn')).toHaveLength(1);
  });

  it.each([
    ['API error', tooLarge()],
    ['bare 413', new HTTPError(413, 'too large', 'POST', 'url', {})],
  ])('sends without files after a "too large" %s', async (_label, error) => {
    const { attempts, events } = await relay('!julian', {
      attachments: [{ name: 'a', size: 1 }],
      sendErrors: [error],
    });

    expect(attempts).toHaveLength(2);
    expect(attempts[1]?.files).toBeUndefined();
    expect(events).toEqual(['send', 'delete original']);
  });

  it.each<[string, Scenario]>([
    ['a file cannot be downloaded', { downloadStatus: 404 }],
    ['sending fails', { sendErrors: [new Error('no access')] }],
    ['sending without files fails as well', { sendErrors: [tooLarge(), new Error('no')] }],
  ])('keeps the original when %s', async (_label, scenario) => {
    const { events, messages } = await relay('!julian', {
      attachments: [{ name: 'a', size: 1 }],
      ...scenario,
    });
    expect(events).toEqual([]);
    expect(messages('error')).toHaveLength(1);
  });

  it('removes its copy when the original cannot be deleted', async () => {
    const { events, messages } = await relay('!julian', { deleteFails: true });

    expect(events).toEqual(['send', 'delete copy']);
    expect(messages('warn')).toHaveLength(1);
  });

  it('leaves a message alone that would grow past the limit', async () => {
    const { events } = await relay(`!julian ${'x'.repeat(1995)}`);
    expect(events).toEqual([]);
  });
});
