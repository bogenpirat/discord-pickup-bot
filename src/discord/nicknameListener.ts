import {
  type Attachment,
  type AttachmentPayload,
  DiscordAPIError,
  GuildPremiumTier,
  HTTPError,
  type Message,
  type MessageCreateOptions,
  MessageFlags,
  MessageType,
  RESTJSONErrorCodes,
  userMention,
} from 'discord.js';
import type { AppContext } from '../app/context.ts';
import { replaceTriggers } from '../domain/nicknames/replaceTriggers.ts';
import { MAX_MESSAGE_LENGTH } from './reply.ts';

const MEBIBYTE = 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 60_000;

/** The sender's own switches that a bot may set as well. */
const COPIED_FLAGS = [MessageFlags.SuppressEmbeds, MessageFlags.SuppressNotifications] as const;

/** Largest file the bot may upload, which depends on how far the server is boosted. */
const uploadLimit = (tier: GuildPremiumTier): number => {
  if (tier === GuildPremiumTier.Tier3) {
    return 100 * MEBIBYTE;
  }
  return (tier === GuildPremiumTier.Tier2 ? 50 : 10) * MEBIBYTE;
};

const isTooLarge = (error: unknown): boolean =>
  (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.RequestEntityTooLarge) ||
  (error instanceof HTTPError && error.status === 413);

const download = async (
  attachment: Attachment,
  fetchFile: typeof fetch,
): Promise<AttachmentPayload> => {
  const response = await fetchFile(attachment.url, {
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`attachment ${attachment.id} answered ${response.status}`);
  }
  return {
    attachment: Buffer.from(await response.arrayBuffer()),
    name: attachment.name,
    ...(attachment.description === null ? {} : { description: attachment.description }),
  };
};

/** Everything of the message but its text and files. */
const copyOptions = (
  message: Message<true>,
  pingedIds: readonly string[],
): MessageCreateOptions => {
  const mentioned = message.mentions.users;
  const repliedUser = message.mentions.repliedUser;
  const repliedTo = message.type === MessageType.Reply ? message.reference?.messageId : undefined;

  return {
    stickers: [...message.stickers.keys()],
    flags: COPIED_FLAGS.filter((flag) => message.flags.has(flag)),
    // Never roles or @everyone: the bot may ping those, its authors may not.
    // The author is linked in the text but left out here, so it stays a link.
    allowedMentions: {
      parse: [],
      // Without duplicates, which Discord refuses.
      users: [...new Set([...mentioned.keys(), ...pingedIds])],
      repliedUser: repliedUser !== null && mentioned.has(repliedUser.id),
    },
    ...(repliedTo === undefined
      ? {}
      : { reply: { messageReference: repliedTo, failIfNotExists: false } }),
  };
};

interface NicknamedText {
  readonly text: string;
  /** Accounts of the people named in it, each once, in order of appearance. */
  readonly pingedIds: readonly string[];
}

const replaceNicknames = (context: AppContext, message: Message<true>): NicknamedText | null => {
  const people = new Map(
    context.nicknames.listPeople(message.guildId).map((person) => [person.trigger, person]),
  );
  const pingedIds = new Set<string>();

  const text = replaceTriggers(message.content, [...people.keys()], (trigger) => {
    const person = people.get(trigger);
    if (person === undefined) {
      return null;
    }
    const nickname = context.nicknames.nextNickname(person);
    if (nickname !== null && person.userId !== null) {
      pingedIds.add(person.userId);
    }
    return nickname;
  });

  return text === null ? null : { text, pingedIds: [...pingedIds] };
};

const sendCopy = async (
  context: AppContext,
  message: Message<true>,
  content: string,
  pingedIds: readonly string[],
  fetchFile: typeof fetch,
): Promise<Message> => {
  const limit = uploadLimit(message.guild.premiumTier);
  const attachments = [...message.attachments.values()];
  const fitting = attachments.filter(({ size }) => size <= limit);
  const logDropped = (count: number): void => {
    context.logger.warn(
      { messageId: message.id, channelId: message.channelId, dropped: count },
      'files too large to repost, dropping them',
    );
  };

  if (fitting.length < attachments.length) {
    logDropped(attachments.length - fitting.length);
  }

  const files = await Promise.all(fitting.map((attachment) => download(attachment, fetchFile)));
  const copy = { ...copyOptions(message, pingedIds), content };

  try {
    return await message.channel.send({ ...copy, files });
  } catch (error) {
    if (files.length === 0 || !isTooLarge(error)) {
      throw error;
    }
    logDropped(files.length);
    return message.channel.send(copy);
  }
};

/** Deletes the original, or takes the copy back so the message is not there twice. */
const replaceOriginal = async (
  context: AppContext,
  message: Message<true>,
  copy: Message,
): Promise<void> => {
  const ids = { messageId: message.id, copyId: copy.id, channelId: message.channelId };
  try {
    await message.delete();
    context.logger.info({ ...ids, authorId: message.author.id }, 'reposted message with nicknames');
  } catch (error) {
    context.logger.warn({ err: error, ...ids }, 'could not delete original, removing the copy');
    await copy.delete();
  }
};

const repost = async (
  context: AppContext,
  message: Message<true>,
  fetchFile: typeof fetch,
): Promise<void> => {
  const nicknamed = replaceNicknames(context, message);
  if (nicknamed === null) {
    return;
  }

  const { text, pingedIds } = nicknamed;
  const content = [
    `${userMention(message.author.id)}: ${text}`,
    ...pingedIds.map((id) => userMention(id)),
  ].join(' ');
  if (content.length > MAX_MESSAGE_LENGTH) {
    context.logger.info(
      { messageId: message.id, channelId: message.channelId, length: content.length },
      'message too long with nicknames, leaving it alone',
    );
    return;
  }

  const copy = await sendCopy(context, message, content, pingedIds, fetchFile);
  await replaceOriginal(context, message, copy);
};

/**
 * Reposts messages containing a `!trigger` with that person's nickname in its
 * place and a ping of that person at the end. The original goes last, so
 * whatever fails before leaves it standing.
 */
export const createNicknameListener =
  (context: AppContext, fetchFile: typeof fetch = fetch) =>
  async (message: Message): Promise<void> => {
    if (
      message.author.bot ||
      !message.inGuild() ||
      (message.type !== MessageType.Default && message.type !== MessageType.Reply) ||
      !message.content.includes('!')
    ) {
      return;
    }

    try {
      await repost(context, message, fetchFile);
    } catch (error) {
      context.logger.error(
        { err: error, messageId: message.id, channelId: message.channelId },
        'could not repost message with nicknames',
      );
    }
  };
