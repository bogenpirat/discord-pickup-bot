import { type Client, DiscordAPIError, RESTJSONErrorCodes } from 'discord.js';
import type { AppContext } from '../app/context.ts';
import {
  nickPeopleKey,
  registerNickCommands,
  unregisterNickCommands,
} from './nickCommandRegistrar.ts';

export interface NewNickPerson {
  readonly guildId: string;
  readonly trigger: string;
  readonly userId: string;
  readonly createdBy: string;
}

export type AddPersonOutcome = 'added' | 'exists' | 'tooManyCommands' | 'registrationFailed';

/** Sets people up and deletes them, always together with their slash commands. */
export interface NickPeople {
  add(person: NewNickPerson): Promise<AddPersonOutcome>;
  /** Answers false when nobody goes by this trigger. */
  remove(guildId: string, trigger: string): Promise<boolean>;
}

const isCommandLimit = (error: unknown): boolean =>
  error instanceof DiscordAPIError &&
  error.code === RESTJSONErrorCodes.MaximumNumberOfApplicationCommandsReached;

export const createNickPeople = (client: Client, context: AppContext): NickPeople => ({
  add: ({ guildId, trigger, userId, createdBy }) =>
    context.mutex.runExclusive(nickPeopleKey(guildId), async () => {
      const now = context.now().epochMilliseconds;
      const person = context.nicknames.addPerson(guildId, trigger, userId, createdBy, now);
      if (person === null) {
        return 'exists';
      }

      try {
        await registerNickCommands(client, guildId, trigger);
        return 'added';
      } catch (error) {
        context.nicknames.removePerson(person);
        context.logger.error(
          { err: error, guildId, trigger },
          'could not register nickname commands',
        );
        return isCommandLimit(error) ? 'tooManyCommands' : 'registrationFailed';
      }
    }),

  remove: (guildId, trigger) =>
    context.mutex.runExclusive(nickPeopleKey(guildId), async () => {
      const person = context.nicknames.findPerson(guildId, trigger);
      if (person === undefined) {
        return false;
      }

      context.nicknames.removePerson(person);
      try {
        await unregisterNickCommands(client, guildId, trigger);
      } catch (error) {
        // Harmless: a leftover command answers that it knows nobody by that
        // name, and the next start cleans it up.
        context.logger.warn({ err: error, guildId, trigger }, 'could not delete nickname commands');
      }
      return true;
    }),
});
