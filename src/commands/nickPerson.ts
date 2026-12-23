import {
  type ChatInputCommandInteraction,
  DiscordAPIError,
  InteractionContextType,
  MessageFlags,
  RESTJSONErrorCodes,
  SlashCommandBuilder,
} from 'discord.js';
import type { AppContext } from '../app/context.ts';
import {
  nickPeopleKey,
  registerNickCommands,
  unregisterNickCommands,
} from '../discord/nickCommandRegistrar.ts';
import { canUseConfig } from '../discord/permissions.ts';
import { replyEphemeral, replyEphemeralLines } from '../discord/reply.ts';
import type { SlashCommand } from '../discord/types.ts';
import { MAX_TRIGGER_LENGTH, parseTrigger } from '../domain/nicknames/trigger.ts';
import { type NickStrings, resolveLocale, stringsFor } from '../ui/strings.ts';

const NAME_OPTION = 'name';
const ACCOUNT_OPTION = 'user';
const MAX_CHOICES = 25;

const definition = new SlashCommandBuilder()
  .setName('nick-person')
  .setDescription('Manage the people who have nicknames')
  .setDescriptionLocalizations({ de: 'Personen mit Spitznamen verwalten' })
  .setContexts(InteractionContextType.Guild)
  .addSubcommand((subcommand) =>
    subcommand
      .setName('add')
      .setNameLocalizations({ de: 'hinzufügen' })
      .setDescription('Set up a person, along with their own nickname commands')
      .setDescriptionLocalizations({ de: 'Eine Person samt eigener Spitznamen-Befehle anlegen' })
      .addStringOption((option) =>
        option
          .setName(NAME_OPTION)
          .setDescription('The word that stands for them, for example julian for !julian')
          .setDescriptionLocalizations({
            de: 'Das Wort, das für die Person steht, zum Beispiel julian für !julian',
          })
          .setRequired(true),
      )
      .addUserOption((option) =>
        option
          .setName(ACCOUNT_OPTION)
          .setNameLocalizations({ de: 'mitglied' })
          .setDescription('Their Discord account, pinged when the word is used')
          .setDescriptionLocalizations({
            de: 'Der Discord-Account der Person, wird beim Verwenden des Worts gepingt',
          })
          .setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('account')
      .setNameLocalizations({ de: 'account' })
      .setDescription('Choose or change the Discord account of a person')
      .setDescriptionLocalizations({ de: 'Den Discord-Account einer Person festlegen oder ändern' })
      .addStringOption((option) =>
        option
          .setName(NAME_OPTION)
          .setDescription('The person whose account to set')
          .setDescriptionLocalizations({ de: 'Die Person, deren Account gesetzt wird' })
          .setAutocomplete(true)
          .setRequired(true),
      )
      .addUserOption((option) =>
        option
          .setName(ACCOUNT_OPTION)
          .setNameLocalizations({ de: 'mitglied' })
          .setDescription('Their Discord account')
          .setDescriptionLocalizations({ de: 'Der Discord-Account der Person' })
          .setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('remove')
      .setNameLocalizations({ de: 'entfernen' })
      .setDescription('Delete a person and all their nicknames')
      .setDescriptionLocalizations({ de: 'Eine Person und alle ihre Spitznamen löschen' })
      .addStringOption((option) =>
        option
          .setName(NAME_OPTION)
          .setDescription('The person to delete')
          .setDescriptionLocalizations({ de: 'Die zu löschende Person' })
          .setAutocomplete(true)
          .setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('list')
      .setNameLocalizations({ de: 'liste' })
      .setDescription('Show everyone who is set up')
      .setDescriptionLocalizations({ de: 'Alle angelegten Personen anzeigen' }),
  );

const isCommandLimit = (error: unknown): boolean =>
  error instanceof DiscordAPIError &&
  error.code === RESTJSONErrorCodes.MaximumNumberOfApplicationCommandsReached;

/** Changes one person. Answers what to tell the caller. */
type PersonChange = (
  interaction: ChatInputCommandInteraction<'raw' | 'cached'>,
  context: AppContext,
  trigger: string,
  strings: NickStrings,
) => Promise<string>;

/** Stores the person and registers their commands. */
const addPerson: PersonChange = async (interaction, context, trigger, strings) => {
  const { guildId } = interaction;
  const person = context.nicknames.addPerson(
    guildId,
    trigger,
    interaction.options.getUser(ACCOUNT_OPTION, true).id,
    interaction.user.id,
    context.now().epochMilliseconds,
  );
  if (person === null) {
    return strings.personExists(trigger);
  }

  try {
    await registerNickCommands(interaction.client, guildId, trigger);
    return strings.personAdded(trigger);
  } catch (error) {
    context.nicknames.removePerson(person);
    context.logger.error({ err: error, guildId, trigger }, 'could not register nickname commands');
    return isCommandLimit(error) ? strings.tooManyCommands : strings.registrationFailed(trigger);
  }
};

const linkAccount: PersonChange = async (interaction, context, trigger, strings) => {
  const person = context.nicknames.findPerson(interaction.guildId, trigger);
  if (person === undefined) {
    return strings.unknownPerson(trigger);
  }
  const { id } = interaction.options.getUser(ACCOUNT_OPTION, true);
  context.nicknames.linkAccount(person, id);
  return strings.accountLinked(trigger, id);
};

/** Deletes the person and their commands. */
const removePerson: PersonChange = async (interaction, context, trigger, strings) => {
  const { guildId } = interaction;
  const person = context.nicknames.findPerson(guildId, trigger);
  if (person === undefined) {
    return strings.unknownPerson(trigger);
  }

  context.nicknames.removePerson(person);
  try {
    await unregisterNickCommands(interaction.client, guildId, trigger);
  } catch (error) {
    // Harmless: a leftover command answers that it knows nobody by that name,
    // and the next start cleans it up.
    context.logger.warn({ err: error, guildId, trigger }, 'could not delete nickname commands');
  }
  return strings.personRemoved(trigger);
};

/** The subcommands that change a person; the remaining one lists them. */
const CHANGES: Readonly<Record<string, PersonChange>> = {
  add: addPerson,
  account: linkAccount,
  remove: removePerson,
};

const listPeople = async (
  interaction: ChatInputCommandInteraction<'raw' | 'cached'>,
  context: AppContext,
  strings: NickStrings,
): Promise<void> => {
  const people = context.nicknames.listPeople(interaction.guildId);
  if (people.length === 0) {
    await replyEphemeral(interaction, strings.noPeople);
    return;
  }
  await replyEphemeralLines(
    interaction,
    people.map((person) =>
      strings.personEntry(
        person.trigger,
        context.nicknames.listNicknames(person).length,
        person.userId,
      ),
    ),
  );
};

const execute = async (
  interaction: ChatInputCommandInteraction,
  context: AppContext,
): Promise<void> => {
  const strings = stringsFor(resolveLocale(interaction.locale));

  if (!interaction.inGuild()) {
    await replyEphemeral(interaction, strings.guildOnly);
    return;
  }

  const settings = context.settings.get(interaction.guildId);
  if (!canUseConfig(interaction, settings, context.powerUserIds)) {
    await replyEphemeral(interaction, strings.missingPermission);
    return;
  }

  const change = CHANGES[interaction.options.getSubcommand()];
  if (change === undefined) {
    await listPeople(interaction, context, strings.nick);
    return;
  }

  const raw = interaction.options.getString(NAME_OPTION, true);
  const trigger = parseTrigger(raw);
  if (trigger === null) {
    // Cut short, since the option takes far more text than a reply can hold.
    const shown = raw.trim().slice(0, 100);
    await replyEphemeral(interaction, strings.nick.invalidTrigger(shown, MAX_TRIGGER_LENGTH));
    return;
  }

  // Changing four commands can take longer than Discord waits for an answer.
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const outcome = await context.mutex.runExclusive(nickPeopleKey(interaction.guildId), () =>
    change(interaction, context, trigger, strings.nick),
  );
  await replyEphemeral(interaction, outcome);
};

export const nickPersonCommand: SlashCommand = {
  name: 'nick-person',
  definition: definition.toJSON(),
  execute,
  autocomplete: async (interaction, context) => {
    const query = interaction.options.getFocused().toLowerCase();
    const people =
      interaction.guildId === null ? [] : context.nicknames.listPeople(interaction.guildId);

    await interaction.respond(
      people
        .filter(({ trigger }) => trigger.includes(query))
        .slice(0, MAX_CHOICES)
        .map(({ trigger }) => ({ name: trigger, value: trigger })),
    );
  },
};
