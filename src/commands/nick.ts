import {
  type ChatInputCommandInteraction,
  InteractionContextType,
  SlashCommandBuilder,
} from 'discord.js';
import type { AppContext } from '../app/context.ts';
import type { NickPerson } from '../db/repositories/nicknameRepository.ts';
import { replyEphemeral, replyPublicLines } from '../discord/reply.ts';
import type { SlashCommand } from '../discord/types.ts';
import {
  NICK_ACTIONS,
  type NickAction,
  nickCommandName,
  parseNickCommandName,
} from '../domain/nicknames/trigger.ts';
import { type NickStrings, resolveLocale, stringsFor } from '../ui/strings.ts';

const NICKNAME_OPTION = 'nick';

/** Short enough to be offered whole as an autocomplete choice, which caps at 100. */
const MAX_NICKNAME_LENGTH = 80;

const MAX_CHOICES = 25;

/** Results go to the channel; a refusal is only for whoever ran the command. */
type NickHandler = (
  interaction: ChatInputCommandInteraction,
  context: AppContext,
  person: NickPerson,
  strings: NickStrings,
) => Promise<void>;

const readNickname = (interaction: ChatInputCommandInteraction): string =>
  interaction.options.getString(NICKNAME_OPTION, true).trim().replace(/\s+/g, ' ');

const addNickname: NickHandler = async (interaction, context, person, strings) => {
  const nickname = readNickname(interaction);
  if (nickname === '') {
    await replyEphemeral(interaction, strings.emptyNickname);
    return;
  }
  const added = context.nicknames.addNickname(
    person,
    nickname,
    interaction.user.id,
    context.now().epochMilliseconds,
  );
  if (!added) {
    await replyEphemeral(interaction, strings.nicknameExists(person.trigger, nickname));
    return;
  }
  await replyPublicLines(interaction, [strings.nicknameAdded(person.trigger, nickname)]);
};

const deleteNickname: NickHandler = async (interaction, context, person, strings) => {
  const nickname = readNickname(interaction);
  const removed = context.nicknames.removeNickname(person, nickname);
  if (removed === null) {
    await replyEphemeral(interaction, strings.nicknameNotFound(person.trigger, nickname));
    return;
  }
  await replyPublicLines(interaction, [strings.nicknameRemoved(person.trigger, removed)]);
};

const listNicknames: NickHandler = async (interaction, context, person, strings) => {
  const nicknames = context.nicknames.listNicknames(person);
  if (nicknames.length === 0) {
    await replyEphemeral(interaction, strings.noNicknames(person.trigger));
    return;
  }
  await replyPublicLines(interaction, [
    strings.listHeading(person.trigger, nicknames.length),
    ...nicknames.map((nickname) => `- ${nickname}`),
  ]);
};

const getNickname: NickHandler = async (interaction, context, person, strings) => {
  const nickname = context.nicknames.nextNickname(person);
  if (nickname === null) {
    await replyEphemeral(interaction, strings.noNicknames(person.trigger));
    return;
  }
  await replyPublicLines(interaction, [nickname]);
};

const HANDLERS: Readonly<Record<NickAction, NickHandler>> = {
  add: addNickname,
  del: deleteNickname,
  list: listNicknames,
  get: getNickname,
};

const DESCRIPTIONS: Readonly<
  Record<NickAction, Readonly<Record<'en' | 'de', (trigger: string) => string>>>
> = {
  add: {
    en: (trigger) => `Add a nickname for ${trigger}`,
    de: (trigger) => `Einen Spitznamen für ${trigger} hinzufügen`,
  },
  del: {
    en: (trigger) => `Delete a nickname of ${trigger}`,
    de: (trigger) => `Einen Spitznamen von ${trigger} löschen`,
  },
  list: {
    en: (trigger) => `List all nicknames of ${trigger}`,
    de: (trigger) => `Alle Spitznamen von ${trigger} auflisten`,
  },
  get: {
    en: (trigger) => `Post one of ${trigger}'s nicknames`,
    de: (trigger) => `Einen Spitznamen von ${trigger} ausgeben`,
  },
};

const definitionFor = (action: NickAction, trigger: string): SlashCommand['definition'] => {
  const builder = new SlashCommandBuilder()
    .setName(nickCommandName(action, trigger))
    .setDescription(DESCRIPTIONS[action].en(trigger))
    .setDescriptionLocalizations({ de: DESCRIPTIONS[action].de(trigger) })
    .setContexts(InteractionContextType.Guild);

  if (action === 'add' || action === 'del') {
    builder.addStringOption((option) =>
      option
        .setName(NICKNAME_OPTION)
        .setDescription('The nickname')
        .setDescriptionLocalizations({ de: 'Der Spitzname' })
        .setMaxLength(MAX_NICKNAME_LENGTH)
        .setAutocomplete(action === 'del')
        .setRequired(true),
    );
  }

  return builder.toJSON();
};

const suggestNicknames =
  (trigger: string): NonNullable<SlashCommand['autocomplete']> =>
  async (interaction, context) => {
    const person =
      interaction.guildId === null
        ? undefined
        : context.nicknames.findPerson(interaction.guildId, trigger);
    const query = interaction.options.getFocused().toLowerCase();
    const matches = person === undefined ? [] : context.nicknames.listNicknames(person);

    await interaction.respond(
      matches
        .filter((nickname) => nickname.toLowerCase().includes(query))
        .slice(0, MAX_CHOICES)
        .map((nickname) => ({ name: nickname, value: nickname })),
    );
  };

const nickCommand = (action: NickAction, trigger: string): SlashCommand => ({
  name: nickCommandName(action, trigger),
  definition: definitionFor(action, trigger),
  execute: async (interaction, context) => {
    const strings = stringsFor(resolveLocale(interaction.locale));

    if (!interaction.inGuild()) {
      await replyEphemeral(interaction, strings.guildOnly);
      return;
    }

    const person = context.nicknames.findPerson(interaction.guildId, trigger);
    if (person === undefined) {
      await replyEphemeral(interaction, strings.nick.unknownPerson(trigger));
      return;
    }

    await HANDLERS[action](interaction, context, person, strings.nick);
  },
  ...(action === 'del' ? { autocomplete: suggestNicknames(trigger) } : {}),
});

/** The slash commands one person brings along: `/addjulian`, `/deljulian` and so on. */
export const nickCommandsFor = (trigger: string): SlashCommand[] =>
  NICK_ACTIONS.map((action) => nickCommand(action, trigger));

/** Builds the command behind a name like `addjulian`; undefined for any other name. */
export const nickCommandFor = (name: string): SlashCommand | undefined => {
  const parsed = parseNickCommandName(name);
  return parsed === null ? undefined : nickCommand(parsed.action, parsed.trigger);
};
