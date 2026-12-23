import type { NicknameBook } from '../../app/nicknameBook.ts';
import type { NickPerson } from '../../db/repositories/nicknameRepository.ts';
import type { AccountLookup, DiscordAccount } from '../../discord/accountLookup.ts';
import type { AddPersonOutcome, NickPeople } from '../../discord/nickPeople.ts';
import { MAX_NICKNAME_LENGTH, parseNickname } from '../../domain/nicknames/nickname.ts';
import { MAX_TRIGGER_LENGTH, parseTrigger } from '../../domain/nicknames/trigger.ts';
import { err, ok, type Result } from '../../lib/result.ts';
import type { Logger } from '../../logger.ts';
import type { HttpResponse, HttpRoute } from '../types.ts';
import { type Gate, type GuildRequest, html, redirect } from './gate.ts';
import {
  accountField,
  NEW_ACCOUNT_FIELD,
  NEW_NAME_FIELD,
  nicknameField,
  nicknamePage,
  type PersonView,
  personAnchor,
  type RefusedForm,
} from './nicknamePage.ts';
import {
  NICK_FORM_PATTERN,
  NICK_PEOPLE_PATTERN,
  NICKNAMES_PATTERN,
  nicknamesPath,
  nickPersonPattern,
} from './paths.ts';
import { type ConsoleStrings, NICKNAME_NOTICES, type NicknameNotice } from './strings.ts';

/** Stands in for a Discord user where the database records who added something. */
const ADDED_BY = 'web-console';

export interface NicknameRoutesDeps {
  readonly gate: Gate;
  readonly nicknames: NicknameBook;
  readonly people: NickPeople;
  readonly accounts: AccountLookup;
  readonly logger: Logger;
  readonly now: () => number;
}

const isNotice = (value: string | null): value is NicknameNotice =>
  NICKNAME_NOTICES.some((notice) => notice === value);

/** Back to the page, scrolled to the person where there is one. */
const done = (guildId: string, notice: NicknameNotice, person?: NickPerson): HttpResponse =>
  redirect(
    `${nicknamesPath(guildId)}?done=${notice}${person === undefined ? '' : `#${personAnchor(person.id)}`}`,
  );

export const nicknameRoutes = (deps: NicknameRoutesDeps): readonly HttpRoute[] => {
  const viewPerson = async (person: NickPerson): Promise<PersonView> => ({
    id: person.id,
    trigger: person.trigger,
    userId: person.userId,
    account: person.userId === null ? null : await deps.accounts.describe(person.userId),
    nicknames: deps.nicknames.listNicknames(person),
  });

  const render = async (
    { guild, locale, strings, csrfToken }: GuildRequest,
    status: number,
    extra: { readonly notice?: string; readonly refused?: RefusedForm },
  ): Promise<HttpResponse> => {
    const people = await Promise.all(deps.nicknames.listPeople(guild.id).map(viewPerson));
    return html(status, nicknamePage({ locale, strings, csrfToken, guild, people, ...extra }));
  };

  const refuse = (
    request: GuildRequest,
    fieldId: string | null,
    message: string,
    typed: Readonly<Record<string, string>> = {},
  ): Promise<HttpResponse> => render(request, 400, { refused: { fieldId, message, typed } });

  /** Finds the account someone typed in, or says what is wrong with it. */
  const findAccount = async (
    guildId: string,
    query: string,
    strings: ConsoleStrings,
  ): Promise<Result<DiscordAccount, string>> => {
    try {
      const match = await deps.accounts.find(guildId, query);
      if (match.kind === 'found') {
        return ok(match.account);
      }
      return err(
        match.kind === 'none'
          ? strings.nicknames.accountNotFound
          : strings.nicknames.accountAmbiguous(
              match.candidates.map(({ username }) => `@${username}`).join(', '),
            ),
      );
    } catch (error) {
      deps.logger.warn({ err: error, guildId }, 'could not look up a member for the web console');
      return err(strings.nicknames.accountUnavailable);
    }
  };

  /** A route about one person, whose id the pattern captures second. */
  const personRoute = (
    action: Parameters<typeof nickPersonPattern>[0],
    handle: (request: GuildRequest, person: NickPerson) => HttpResponse | Promise<HttpResponse>,
  ): HttpRoute =>
    deps.gate.guildRoute(['POST'], nickPersonPattern(action), (request) => {
      const personId = Number(request.match[2]);
      const person = deps.nicknames
        .listPeople(request.guild.id)
        .find((candidate) => candidate.id === personId);
      return person === undefined
        ? refuse(request, null, request.strings.nicknames.personGone)
        : handle(request, person);
    });

  const page = deps.gate.guildRoute(['GET', 'HEAD'], NICKNAMES_PATTERN, (request) => {
    const notice = request.request.query.get('done');
    return render(
      request,
      200,
      isNotice(notice) ? { notice: request.strings.nicknames.notice[notice] } : {},
    );
  });

  // A refused form leaves its own address in the browser, where nothing is
  // served. Opening that again should lead back to the tab.
  const formAddress = deps.gate.guildRoute(['GET', 'HEAD'], NICK_FORM_PATTERN, ({ guild }) =>
    redirect(nicknamesPath(guild.id)),
  );

  const addPerson = deps.gate.guildRoute(['POST'], NICK_PEOPLE_PATTERN, async (request) => {
    const { form, guild, strings } = request;
    const name = form.get('name') ?? '';
    const account = form.get('account') ?? '';
    const typed = { [NEW_NAME_FIELD]: name, [NEW_ACCOUNT_FIELD]: account };

    const trigger = parseTrigger(name);
    if (trigger === null) {
      const message = strings.nicknames.invalidName(MAX_TRIGGER_LENGTH);
      return refuse(request, NEW_NAME_FIELD, message, typed);
    }

    const found = await findAccount(guild.id, account, strings);
    if (!found.ok) {
      return refuse(request, NEW_ACCOUNT_FIELD, found.error, typed);
    }

    const userId = found.value.id;
    const outcome = await deps.people.add({
      guildId: guild.id,
      trigger,
      userId,
      createdBy: ADDED_BY,
    });
    if (outcome !== 'added') {
      const messages: Readonly<Record<Exclude<AddPersonOutcome, 'added'>, string>> = {
        exists: strings.nicknames.personExists,
        tooManyCommands: strings.nicknames.tooManyCommands,
        registrationFailed: strings.nicknames.registrationFailed,
      };
      return refuse(
        request,
        outcome === 'exists' ? NEW_NAME_FIELD : null,
        messages[outcome],
        typed,
      );
    }

    deps.logger.info({ guildId: guild.id, trigger, userId }, 'nick person added in web console');
    return done(guild.id, 'personAdded', deps.nicknames.findPerson(guild.id, trigger));
  });

  const removePerson = personRoute('remove', async ({ guild }, { trigger }) => {
    await deps.people.remove(guild.id, trigger);
    deps.logger.info({ guildId: guild.id, trigger }, 'nick person removed in web console');
    return done(guild.id, 'personRemoved');
  });

  const linkAccount = personRoute('account', async (request, person) => {
    const { form, guild, strings } = request;
    const query = form.get('account') ?? '';
    const found = await findAccount(guild.id, query, strings);
    if (!found.ok) {
      const fieldId = accountField(person.id);
      return refuse(request, fieldId, found.error, { [fieldId]: query });
    }

    const userId = found.value.id;
    deps.nicknames.linkAccount(person, userId);
    deps.logger.info(
      { guildId: guild.id, trigger: person.trigger, userId },
      'nick account linked in web console',
    );
    return done(guild.id, 'accountLinked', person);
  });

  const addNickname = personRoute('nicknames', (request, person) => {
    const { form, guild, strings } = request;
    const raw = form.get('nickname') ?? '';
    const fieldId = nicknameField(person.id);

    const nickname = parseNickname(raw);
    if (nickname === null) {
      const message = strings.nicknames.invalidNickname(MAX_NICKNAME_LENGTH);
      return refuse(request, fieldId, message, { [fieldId]: raw });
    }
    if (!deps.nicknames.addNickname(person, nickname, ADDED_BY, deps.now())) {
      return refuse(request, fieldId, strings.nicknames.nicknameExists, { [fieldId]: raw });
    }

    deps.logger.info(
      { guildId: guild.id, trigger: person.trigger, nickname },
      'nickname added in web console',
    );
    return done(guild.id, 'nicknameAdded', person);
  });

  const removeNickname = personRoute('nicknames/remove', ({ form, guild }, person) => {
    const nickname = deps.nicknames.removeNickname(person, form.get('nickname') ?? '');
    deps.logger.info(
      { guildId: guild.id, trigger: person.trigger, nickname },
      'nickname removed in web console',
    );
    return done(guild.id, 'nicknameRemoved', person);
  });

  return [page, formAddress, addPerson, removePerson, linkAccount, addNickname, removeNickname];
};
