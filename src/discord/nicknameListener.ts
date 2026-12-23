import {
  type Attachment,
  type AttachmentPayload,
  DiscordAPIError,
  escapeMarkdown,
  GuildPremiumTier,
  HTTPError,
  type Message,
  type MessageCreateOptions,
  MessageFlags,
  MessageType,
  RESTJSONErrorCodes,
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

/** The author's name in this server. Members are not cached, so it has to be asked for. */
const displayNameOf = async (message: Message<true>): Promise<string> => {
  const member = await message.guild.members.fetch(message.author.id).catch(() => null);
  return member?.displayName ?? message.author.displayName;
};

/** Everything of the message but its text and files. */
const copyOptions = (message: Message<true>): MessageCreateOptions => {
  const mentioned = message.mentions.users;
  const repliedUser = message.mentions.repliedUser;
  const repliedTo = message.type === MessageType.Reply ? message.reference?.messageId : undefined;

  return {
    stickers: [...message.stickers.keys()],
    flags: COPIED_FLAGS.filter((flag) => message.flags.has(flag)),
    // Never roles or @everyone: the bot may ping those, its authors may not.
    allowedMentions: {
      parse: [],
      users: [...mentioned.keys()],
      repliedUser: repliedUser !== null && mentioned.has(repliedUser.id),
    },
    ...(repliedTo === undefined
      ? {}
      : { reply: { messageReference: repliedTo, failIfNotExists: false } }),
  };
};

const replaceNicknames = (context: AppContext, message: Message<true>): string | null => {
  const people = new Map(
    context.nicknames.listPeople(message.guildId).map((person) => [person.trigger, person]),
  );
  return replaceTriggers(message.content, [...people.keys()], (trigger) => {
    const person = people.get(trigger);
    return person === undefined ? null : context.nicknames.nextNickname(person);
  });
};

const sendCopy = async (
  context: AppContext,
  message: Message<true>,
  content: string,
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
  const copy = { ...copyOptions(message), content };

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
  const text = replaceNicknames(context, message);
  if (text === null) {
    return;
  }

  const content = `${escapeMarkdown(await displayNameOf(message))}: ${text}`;
  if (content.length > MAX_MESSAGE_LENGTH) {
    context.logger.info(
      { messageId: message.id, channelId: message.channelId, length: content.length },
      'message too long with nicknames, leaving it alone',
    );
    return;
  }

  await replaceOriginal(context, message, await sendCopy(context, message, content, fetchFile));
};

/**
 * Reposts messages containing a `!trigger` with that person's nickname in its
 * place. The original goes last, so whatever fails before leaves it standing.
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
