import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  RESTPostAPIApplicationCommandsJSONBody,
} from 'discord.js';
import type { AppContext } from '../app/context.ts';
import { describeCommand } from '../audit/subject.ts';
import { resolveLocale, stringsFor } from '../ui/strings.ts';
import { replyEphemeral } from './reply.ts';
import type { SlashCommand } from './types.ts';

export interface CommandRegistry {
  readonly definitions: readonly RESTPostAPIApplicationCommandsJSONBody[];
  dispatch(interaction: ChatInputCommandInteraction, context: AppContext): Promise<void>;
  dispatchAutocomplete(interaction: AutocompleteInteraction, context: AppContext): Promise<void>;
}

/**
 * `findDynamic` resolves commands that are registered while the bot runs, so
 * they are in neither the list nor the definitions.
 */
export const createCommandRegistry = (
  commands: readonly SlashCommand[],
  findDynamic: (name: string) => SlashCommand | undefined = () => undefined,
): CommandRegistry => {
  const byName = new Map(commands.map((command) => [command.name, command]));
  const find = (name: string): SlashCommand | undefined => byName.get(name) ?? findDynamic(name);

  return {
    definitions: commands.map((command) => command.definition),

    dispatch: async (interaction, context) => {
      const command = find(interaction.commandName);
      if (command === undefined) {
        return;
      }

      try {
        await context.audit.record(describeCommand(interaction), () =>
          command.execute(interaction, context),
        );
      } catch (error) {
        context.logger.error(
          { err: error, command: interaction.commandName },
          'slash command failed',
        );
        const strings = stringsFor(resolveLocale(interaction.locale));
        await replyEphemeral(interaction, strings.unexpectedError).catch(() => undefined);
      }
    },

    dispatchAutocomplete: async (interaction, context) => {
      const command = find(interaction.commandName);
      if (command?.autocomplete === undefined) {
        return;
      }

      try {
        await command.autocomplete(interaction, context);
      } catch (error) {
        context.logger.error(
          { err: error, command: interaction.commandName },
          'autocomplete failed',
        );
      }
    },
  };
};
