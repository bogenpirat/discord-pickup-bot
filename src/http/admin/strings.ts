import type { AppLocale } from '../../ui/strings.ts';
import type { GuildTab } from './pages.ts';
import type { FormProblem } from './settingsForm.ts';

/** What the nicknames tab confirms after a change, named in the URL it returns to. */
export const NICKNAME_NOTICES = [
  'personAdded',
  'personRemoved',
  'accountLinked',
  'nicknameAdded',
  'nicknameRemoved',
] as const;

export type NicknameNotice = (typeof NICKNAME_NOTICES)[number];

export interface NicknameConsoleStrings {
  readonly intro: string;
  readonly newPersonHeading: string;
  readonly name: string;
  readonly nameHint: (maxLength: number) => string;
  readonly account: string;
  readonly accountHint: string;
  readonly createPerson: string;
  readonly nobody: string;
  readonly noAccount: string;
  readonly unknownAccount: (userId: string) => string;
  readonly noNicknames: string;
  readonly newNickname: string;
  readonly add: string;
  readonly removeNickname: (nickname: string) => string;
  readonly changeAccount: string;
  readonly removePerson: string;
  readonly removePersonWarning: (trigger: string) => string;
  readonly removePersonConfirm: string;
  readonly notice: Readonly<Record<NicknameNotice, string>>;
  readonly invalidName: (maxLength: number) => string;
  readonly personExists: string;
  readonly tooManyCommands: string;
  readonly registrationFailed: string;
  readonly personGone: string;
  readonly accountNotFound: string;
  readonly accountAmbiguous: (usernames: string) => string;
  readonly accountUnavailable: string;
  readonly invalidNickname: (maxLength: number) => string;
  readonly nicknameExists: string;
}

export interface ConsoleStrings {
  readonly brand: string;
  readonly loginHeading: string;
  readonly loginIntro: string;
  readonly username: string;
  readonly password: string;
  readonly loginButton: string;
  readonly loginFailed: string;
  readonly loginThrottled: string;
  readonly logout: string;
  readonly serversHeading: string;
  readonly serversIntro: string;
  readonly serversEmpty: string;
  readonly allServers: string;
  readonly saved: string;
  readonly watchRemoved: string;
  readonly fixProblems: string;
  readonly save: string;
  readonly noChannel: string;
  readonly noRole: string;
  readonly missingOption: (id: string) => string;
  readonly announcement: string;
  readonly gameHeading: string;
  readonly gameIntro: string;
  readonly cinemaHeading: string;
  readonly cinemaIntro: string;
  readonly role: string;
  readonly roleHint: string;
  readonly fallbackChannel: string;
  readonly fallbackChannelHint: string;
  readonly iconsHeading: string;
  readonly iconsIntro: string;
  readonly generalHeading: string;
  readonly timezone: string;
  readonly timezoneHint: string;
  readonly adminRole: string;
  readonly adminRoleHint: string;
  readonly steamHeading: string;
  readonly steamChannel: string;
  readonly steamChannelHint: string;
  readonly watchesHeading: string;
  readonly watchesEmpty: string;
  readonly watchPending: string;
  readonly remove: string;
  readonly problem: Readonly<Record<FormProblem, string>>;
  readonly notFound: string;
  readonly crossSite: string;
  readonly tabsLabel: string;
  readonly tabs: Readonly<Record<GuildTab, string>>;
  readonly nicknames: NicknameConsoleStrings;
}

const de: ConsoleStrings = {
  brand: 'Pickup-Bot',
  loginHeading: 'Anmelden',
  loginIntro: 'Melde dich an, um die Einstellungen des Bots zu bearbeiten.',
  username: 'Benutzername',
  password: 'Passwort',
  loginButton: 'Anmelden',
  loginFailed: 'Benutzername oder Passwort stimmt nicht.',
  loginThrottled: 'Zu viele Fehlversuche. Versuch es in ein paar Minuten noch einmal.',
  logout: 'Abmelden',
  serversHeading: 'Server',
  serversIntro: 'Wähle einen Server, um seine Einstellungen zu bearbeiten.',
  serversEmpty: 'Der Bot ist gerade auf keinem Server.',
  allServers: 'Alle Server',
  saved: 'Gespeichert.',
  watchRemoved: 'Das Spiel wird nicht mehr beobachtet.',
  fixProblems: 'Nichts gespeichert. Bitte korrigiere die markierten Felder.',
  save: 'Speichern',
  noChannel: '— kein Kanal —',
  noRole: '— keine Rolle —',
  missingOption: (id) => `nicht mehr vorhanden (${id})`,
  announcement: 'Ankündigungen',
  gameHeading: 'Valorant-Pickup',
  gameIntro: 'Die Runde, die mit /valo oder /pickup ausgerufen wird.',
  cinemaHeading: 'Filmabend',
  cinemaIntro: 'Der Filmabend, der mit /cinema ausgerufen wird.',
  role: 'Erwähnte Rolle',
  roleHint: 'Wird beim Ausrufen gepingt.',
  fallbackChannel: 'Ausweich-Kanal',
  fallbackChannelHint: 'Nur genutzt, wenn der Bot im aufrufenden Kanal nicht schreiben darf.',
  iconsHeading: 'Icons',
  iconsIntro:
    'Für die drei Antworten bei /valo. Unicode-Emoji oder ein Server-Emoji wie <:name:123456789012345678>, leer lassen für das Standard-Icon. Der Filmabend hat feste Icons.',
  generalHeading: 'Allgemein',
  timezone: 'Zeitzone',
  timezoneHint: 'IANA-Zeitzone, in der Startzeiten gelesen werden, z. B. Europe/Berlin.',
  adminRole: 'Admin-Rolle',
  adminRoleHint:
    'Darf zusätzlich zu „Server verwalten“ die Config-Befehle nutzen und fremde Pickup-Zeiten ändern.',
  steamHeading: 'Steam-Releases',
  steamChannel: 'Beobachteter Kanal',
  steamChannelHint:
    'Steam-Links zu unveröffentlichten Spielen in diesem Kanal werden bis zum Release verfolgt.',
  watchesHeading: 'Beobachtete Spiele',
  watchesEmpty: 'Gerade wird kein Spiel beobachtet.',
  watchPending: 'noch kein Datum bekannt',
  remove: 'Entfernen',
  problem: {
    unknownChannel: 'Diesen Kanal gibt es auf dem Server nicht.',
    unknownRole: 'Diese Rolle gibt es auf dem Server nicht.',
    invalidEmoji: 'Das sieht nicht nach einem Emoji aus.',
    invalidTimezone: 'Unbekannte Zeitzone. Beispiel: Europe/Berlin.',
  },
  notFound: 'Diese Seite gibt es nicht.',
  crossSite: 'Die Anfrage kam nicht von dieser Seite. Lade sie neu und versuch es noch einmal.',
  tabsLabel: 'Bereiche',
  tabs: { settings: 'Einstellungen', nicknames: 'Spitznamen' },
  nicknames: {
    intro:
      'Schreibt jemand !name in einer Nachricht, setzt der Bot dort einen Spitznamen der Person ein und pingt sie.',
    newPersonHeading: 'Person anlegen',
    name: 'Name',
    nameHint: (maxLength) =>
      `Das Wort hinter dem Ausrufezeichen, z. B. julian für !julian. Buchstaben, Ziffern und _, höchstens ${maxLength} Zeichen.`,
    account: 'Discord-Account',
    accountHint: 'Benutzername, Spitzname auf dem Server oder User-ID.',
    createPerson: 'Anlegen',
    nobody: 'Es ist noch niemand angelegt.',
    noAccount: 'Kein Account verknüpft, wird nicht gepingt',
    unknownAccount: (userId) => `Unbekannter Account (${userId})`,
    noNicknames: 'Noch keine Spitznamen.',
    newNickname: 'Neuer Spitzname',
    add: 'Hinzufügen',
    removeNickname: (nickname) => `„${nickname}“ löschen`,
    changeAccount: 'Account ändern',
    removePerson: 'Person löschen',
    removePersonWarning: (trigger) =>
      `Löscht ${trigger} samt allen Spitznamen und Befehlen. Das lässt sich nicht rückgängig machen.`,
    removePersonConfirm: 'Endgültig löschen',
    notice: {
      personAdded: 'Person angelegt.',
      personRemoved: 'Person gelöscht.',
      accountLinked: 'Account gespeichert.',
      nicknameAdded: 'Spitzname hinzugefügt.',
      nicknameRemoved: 'Spitzname gelöscht.',
    },
    invalidName: (maxLength) =>
      `Als Name gehen nur Buchstaben, Ziffern und _, höchstens ${maxLength} Zeichen.`,
    personExists: 'Diese Person gibt es schon.',
    tooManyCommands:
      'Discord erlaubt nur 100 Befehle pro Server, und jede Person braucht vier davon. Lösche erst jemanden.',
    registrationFailed:
      'Die Befehle für diese Person ließen sich nicht bei Discord anlegen. Bitte versuch es später noch einmal.',
    personGone: 'Diese Person gibt es nicht mehr.',
    accountNotFound: 'Auf dem Server gibt es niemanden mit diesem Namen oder dieser ID.',
    accountAmbiguous: (usernames) => `Das passt auf mehrere. Gib einen davon ein: ${usernames}`,
    accountUnavailable: 'Discord antwortet gerade nicht. Bitte versuch es noch einmal.',
    invalidNickname: (maxLength) => `Ein Spitzname braucht 1 bis ${maxLength} Zeichen.`,
    nicknameExists: 'Diesen Spitznamen hat die Person schon.',
  },
};

const en: ConsoleStrings = {
  brand: 'Pickup bot',
  loginHeading: 'Sign in',
  loginIntro: "Sign in to edit the bot's settings.",
  username: 'Username',
  password: 'Password',
  loginButton: 'Sign in',
  loginFailed: 'Wrong username or password.',
  loginThrottled: 'Too many failed attempts. Try again in a few minutes.',
  logout: 'Sign out',
  serversHeading: 'Servers',
  serversIntro: 'Pick a server to edit its settings.',
  serversEmpty: 'The bot is not in any server right now.',
  allServers: 'All servers',
  saved: 'Saved.',
  watchRemoved: 'The game is no longer being watched.',
  fixProblems: 'Nothing was saved. Please fix the marked fields.',
  save: 'Save',
  noChannel: '— no channel —',
  noRole: '— no role —',
  missingOption: (id) => `no longer exists (${id})`,
  announcement: 'announcements',
  gameHeading: 'Valorant pickup',
  gameIntro: 'The game called with /valo or /pickup.',
  cinemaHeading: 'Movie night',
  cinemaIntro: 'The movie night called with /cinema.',
  role: 'Mentioned role',
  roleHint: 'Pinged when the call goes out.',
  fallbackChannel: 'Fallback channel',
  fallbackChannelHint: 'Only used when the bot cannot post in the channel the command was used in.',
  iconsHeading: 'Icons',
  iconsIntro:
    'For the three responses on /valo. A unicode emoji or a server emoji such as <:name:123456789012345678>, empty for the default. Movie nights have fixed icons.',
  generalHeading: 'General',
  timezone: 'Time zone',
  timezoneHint: 'IANA time zone start times are read in, e.g. Europe/Berlin.',
  adminRole: 'Admin role',
  adminRoleHint:
    "May use the config commands alongside Manage Server, and change other people's pickup times.",
  steamHeading: 'Steam releases',
  steamChannel: 'Watched channel',
  steamChannelHint: 'Steam links to unreleased games posted here are followed until release.',
  watchesHeading: 'Watched games',
  watchesEmpty: 'No games are being watched right now.',
  watchPending: 'no date yet',
  remove: 'Remove',
  problem: {
    unknownChannel: 'That channel does not exist on this server.',
    unknownRole: 'That role does not exist on this server.',
    invalidEmoji: 'That does not look like an emoji.',
    invalidTimezone: 'Unknown time zone. Example: Europe/Berlin.',
  },
  notFound: 'There is no such page.',
  crossSite: 'That request did not come from this page. Reload it and try again.',
  tabsLabel: 'Sections',
  tabs: { settings: 'Settings', nicknames: 'Nicknames' },
  nicknames: {
    intro:
      "When someone writes !name in a message, the bot puts one of that person's nicknames there and pings them.",
    newPersonHeading: 'Add a person',
    name: 'Name',
    nameHint: (maxLength) =>
      `The word after the exclamation mark, e.g. julian for !julian. Letters, digits and _, at most ${maxLength} characters.`,
    account: 'Discord account',
    accountHint: 'Username, server nickname or user ID.',
    createPerson: 'Add person',
    nobody: 'Nobody has been set up yet.',
    noAccount: 'No account linked, not pinged',
    unknownAccount: (userId) => `Unknown account (${userId})`,
    noNicknames: 'No nicknames yet.',
    newNickname: 'New nickname',
    add: 'Add',
    removeNickname: (nickname) => `Delete "${nickname}"`,
    changeAccount: 'Change account',
    removePerson: 'Delete person',
    removePersonWarning: (trigger) =>
      `Deletes ${trigger} along with all their nicknames and commands. This cannot be undone.`,
    removePersonConfirm: 'Delete for good',
    notice: {
      personAdded: 'Person added.',
      personRemoved: 'Person deleted.',
      accountLinked: 'Account saved.',
      nicknameAdded: 'Nickname added.',
      nicknameRemoved: 'Nickname deleted.',
    },
    invalidName: (maxLength) =>
      `A name can only have letters, digits and _, at most ${maxLength} characters.`,
    personExists: 'That person already exists.',
    tooManyCommands:
      'Discord allows only 100 commands per server, and each person needs four of them. Delete someone first.',
    registrationFailed:
      "This person's commands could not be registered with Discord. Please try again later.",
    personGone: 'That person no longer exists.',
    accountNotFound: 'Nobody on this server has that name or ID.',
    accountAmbiguous: (usernames) => `That fits several people. Enter one of these: ${usernames}`,
    accountUnavailable: 'Discord is not responding right now. Please try again.',
    invalidNickname: (maxLength) => `A nickname needs 1 to ${maxLength} characters.`,
    nicknameExists: 'That person already has this nickname.',
  },
};

const CONSOLE_STRINGS: Readonly<Record<AppLocale, ConsoleStrings>> = { de, en };

export const consoleStringsFor = (locale: AppLocale): ConsoleStrings => CONSOLE_STRINGS[locale];
