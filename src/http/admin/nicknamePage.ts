import type { DiscordAccount } from '../../discord/accountLookup.ts';
import type { DirectoryGuild } from '../../discord/guildDirectory.ts';
import { MAX_NICKNAME_LENGTH } from '../../domain/nicknames/nickname.ts';
import { MAX_TRIGGER_LENGTH } from '../../domain/nicknames/trigger.ts';
import type { AppLocale } from '../../ui/strings.ts';
import { csrfInput, escapeHtml, flash, guildHeader, layout, section } from './pages.ts';
import { nickPeoplePath, nickPersonPath } from './paths.ts';
import type { ConsoleStrings } from './strings.ts';

export interface PersonView {
  readonly id: number;
  readonly trigger: string;
  readonly userId: string | null;
  /** Null when there is no account, or Discord cannot say whose it is. */
  readonly account: DiscordAccount | null;
  readonly nicknames: readonly string[];
}

/** A form that was refused: which one, why, and what had been typed into it. */
export interface RefusedForm {
  /** The id of the field at fault, or null when it is none in particular. */
  readonly fieldId: string | null;
  readonly message: string;
  /** What was typed, by field id. */
  readonly typed: Readonly<Record<string, string>>;
}

export interface NicknamePageView {
  readonly locale: AppLocale;
  readonly strings: ConsoleStrings;
  readonly csrfToken: string;
  readonly guild: DirectoryGuild;
  readonly people: readonly PersonView[];
  readonly notice?: string;
  readonly refused?: RefusedForm;
}

export const NEW_NAME_FIELD = 'new-name';
export const NEW_ACCOUNT_FIELD = 'new-account';
export const accountField = (personId: number): string => `account-${personId}`;
export const nicknameField = (personId: number): string => `nickname-${personId}`;
export const personAnchor = (personId: number): string => `person-${personId}`;

interface FieldOptions {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly hint?: string;
  readonly maxLength?: number;
  /** Placed next to the input rather than below it. */
  readonly button?: string;
}

const textField = (view: NicknamePageView, options: FieldOptions): string => {
  const { id, hint, maxLength, button } = options;
  const problem = view.refused?.fieldId === id ? view.refused.message : undefined;
  const describedBy = [
    ...(hint === undefined ? [] : [`${id}-hint`]),
    ...(problem === undefined ? [] : [`${id}-error`]),
  ].join(' ');
  const typed = view.refused?.typed[id] ?? '';

  const input = `<input id="${id}" name="${options.name}" required autocomplete="off" spellcheck="false" value="${escapeHtml(typed)}"${maxLength === undefined ? '' : ` maxlength="${maxLength}"`}${describedBy === '' ? '' : ` aria-describedby="${describedBy}"`}${problem === undefined ? '' : ' aria-invalid="true" autofocus'}>`;

  return `<div class="field"><label for="${id}">${escapeHtml(options.label)}</label>
${button === undefined ? input : `<div class="inline">${input}<button type="submit">${escapeHtml(button)}</button></div>`}${hint === undefined ? '' : `<p class="hint" id="${id}-hint">${escapeHtml(hint)}</p>`}${problem === undefined ? '' : `<p class="error" id="${id}-error">${escapeHtml(problem)}</p>`}</div>`;
};

const postForm = (view: NicknamePageView, action: string, body: string): string =>
  `<form method="post" action="${action}">${csrfInput(view.csrfToken)}${body}</form>`;

const describeAccount = (view: NicknamePageView, person: PersonView): string => {
  if (person.userId === null) {
    return `<span class="warn">${escapeHtml(view.strings.nicknames.noAccount)}</span>`;
  }
  return escapeHtml(
    person.account === null
      ? view.strings.nicknames.unknownAccount(person.userId)
      : `${person.account.displayName} (@${person.account.username})`,
  );
};

const nicknameList = (view: NicknamePageView, person: PersonView): string => {
  const strings = view.strings.nicknames;
  if (person.nicknames.length === 0) {
    return `<p class="empty">${escapeHtml(strings.noNicknames)}</p>`;
  }

  return `<ul class="nicks">${person.nicknames
    .map((nickname) => {
      const label = escapeHtml(strings.removeNickname(nickname));
      const button = `<input type="hidden" name="nickname" value="${escapeHtml(nickname)}"><button class="cross" type="submit" aria-label="${label}" title="${label}">×</button>`;
      return `<li><span>${escapeHtml(nickname)}</span>${postForm(view, nickPersonPath(view.guild.id, person.id, 'nicknames/remove'), button)}</li>`;
    })
    .join('')}</ul>`;
};

const personCard = (view: NicknamePageView, person: PersonView): string => {
  const strings = view.strings.nicknames;
  const pathTo = (action: Parameters<typeof nickPersonPath>[2]): string =>
    nickPersonPath(view.guild.id, person.id, action);
  // Stays unfolded for someone who still needs an account, or just got it wrong.
  const accountOpen =
    person.userId === null || view.refused?.fieldId === accountField(person.id) ? ' open' : '';

  return `<section class="card" id="${personAnchor(person.id)}">
<header><h2>!${escapeHtml(person.trigger)}</h2><p>${describeAccount(view, person)}</p></header>
${nicknameList(view, person)}
${postForm(
  view,
  pathTo('nicknames'),
  textField(view, {
    id: nicknameField(person.id),
    name: 'nickname',
    label: strings.newNickname,
    maxLength: MAX_NICKNAME_LENGTH,
    button: strings.add,
  }),
)}
<details${accountOpen}><summary>${escapeHtml(strings.changeAccount)}</summary>
${postForm(
  view,
  pathTo('account'),
  textField(view, {
    id: accountField(person.id),
    name: 'account',
    label: strings.account,
    hint: strings.accountHint,
    button: view.strings.save,
  }),
)}</details>
<details><summary>${escapeHtml(strings.removePerson)}</summary>
<p class="hint">${escapeHtml(strings.removePersonWarning(person.trigger))}</p>
${postForm(view, pathTo('remove'), `<div class="field"><button class="danger" type="submit">${escapeHtml(strings.removePersonConfirm)}</button></div>`)}</details>
</section>`;
};

export const nicknamePage = (view: NicknamePageView): string => {
  const strings = view.strings.nicknames;

  const notice =
    view.refused !== undefined
      ? flash('bad', view.refused.message)
      : view.notice === undefined
        ? ''
        : flash('ok', view.notice);

  const newPerson = postForm(
    view,
    nickPeoplePath(view.guild.id),
    textField(view, {
      id: NEW_NAME_FIELD,
      name: 'name',
      label: strings.name,
      hint: strings.nameHint(MAX_TRIGGER_LENGTH),
      // One more than a name may have, for a leading exclamation mark.
      maxLength: MAX_TRIGGER_LENGTH + 1,
    }) +
      textField(view, {
        id: NEW_ACCOUNT_FIELD,
        name: 'account',
        label: strings.account,
        hint: strings.accountHint,
      }) +
      `<div class="field"><button type="submit">${escapeHtml(strings.createPerson)}</button></div>`,
  );

  return layout({
    locale: view.locale,
    strings: view.strings,
    title: `${view.guild.name} · ${view.strings.tabs.nicknames}`,
    csrfToken: view.csrfToken,
    body: `${guildHeader(view.guild, view.strings, 'nicknames')}
${notice}
<p class="lead">${escapeHtml(strings.intro)}</p>
${section(strings.newPersonHeading, null, newPerson)}
${view.people.length === 0 ? `<p class="empty">${escapeHtml(strings.nobody)}</p>` : view.people.map((person) => personCard(view, person)).join('\n')}`,
  });
};
