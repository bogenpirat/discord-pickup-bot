import type { PickupChoice } from '../domain/pickupChoice.ts';
import type { CinemaChoice, PickupTheme } from '../domain/pickupTheme.ts';
import type { MatchOutcome } from '../domain/valorant/matchSummary.ts';
import type { RiotIdProblem } from '../domain/valorant/riotId.ts';

export const APP_LOCALES = ['de', 'en'] as const;

export type AppLocale = (typeof APP_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = 'de';

export const resolveLocale = (discordLocale: string | null | undefined): AppLocale =>
  discordLocale?.startsWith('en') === true ? 'en' : DEFAULT_LOCALE;

/**
 * The replies a pickup call and a time change send back to whoever ran them.
 * Each theme words these its own way and names its own commands.
 */
export interface PickupCallStrings {
  readonly noFallbackChannel: string;
  readonly posted: (url: string) => string;
  readonly postedElsewhere: (channelId: string, url: string) => string;
  readonly noTimeFound: string;
  readonly noPickupToEdit: string;
  readonly timeUpdated: (url: string) => string;
}

/** Everything a `/cinema` movie night says differently from a game call. */
export interface CinemaStrings extends PickupCallStrings {
  /** The marquee above the title. */
  readonly marquee: string;
  /** Title when the caller wrote nothing, so the poster is never blank. */
  readonly untitled: string;
  /** Sent alongside the role ping, ahead of the poster. */
  readonly curtainUp: string;
  readonly showtime: string;
  /** TMDB's audience score out of ten, and how many votes it rests on. */
  readonly rating: (score: number, votes: number) => string;
  /** How long the film runs, given in minutes. */
  readonly runtime: (minutes: number) => string;
  readonly choice: Readonly<Record<CinemaChoice, string>>;
  readonly closeButton: string;
  readonly openFooter: (screening: number) => string;
  readonly closedFooter: (screening: number) => string;
  /** `feature` is the linked film's title, when there is one. */
  readonly calendarTitle: (guildName: string | null, feature: string | null) => string;
  /** The film was linked, but TMDB could not tell what it is. */
  readonly movieNotFound: string;
  /** No time was found next to a linked film, whose poster now carries the text. */
  readonly noShowtimeFound: string;
  readonly configChannelSaved: (channelId: string) => string;
  readonly configRoleSaved: (roleId: string) => string;
  readonly configRoleCleared: string;
}

/** Everything the nickname commands say. */
export interface NickStrings {
  readonly invalidTrigger: (value: string, maxLength: number) => string;
  readonly personExists: (trigger: string) => string;
  readonly personAdded: (trigger: string) => string;
  readonly tooManyCommands: string;
  readonly registrationFailed: (trigger: string) => string;
  readonly personRemoved: (trigger: string) => string;
  readonly unknownPerson: (trigger: string) => string;
  readonly noPeople: string;
  readonly personEntry: (trigger: string, nicknames: number, userId: string | null) => string;
  readonly accountLinked: (trigger: string, userId: string) => string;
  readonly emptyNickname: string;
  readonly nicknameAdded: (trigger: string, nickname: string) => string;
  readonly nicknameExists: (trigger: string, nickname: string) => string;
  readonly nicknameRemoved: (trigger: string, nickname: string) => string;
  readonly nicknameNotFound: (trigger: string, nickname: string) => string;
  readonly noNicknames: (trigger: string) => string;
  readonly listHeading: (trigger: string, nicknames: number) => string;
}

export interface Strings extends PickupCallStrings {
  readonly cinema: CinemaStrings;
  readonly nick: NickStrings;
  readonly choice: Readonly<Record<PickupChoice, string>>;
  readonly closeButton: string;
  readonly calendarTitle: (guildName: string | null) => string;
  readonly calendarDetails: (messageUrl: string) => string;
  readonly calendarGoogleButton: string;
  readonly calendarIcalButton: string;
  readonly title: string;
  readonly noneYet: string;
  readonly moreNames: (count: number) => string;
  readonly startsAt: string;
  readonly organizer: string;
  readonly closedFooter: string;
  readonly openFooter: string;
  readonly noFallbackChannel: string;
  readonly channelUnavailable: string;
  readonly pickupNotFound: string;
  readonly pickupAlreadyClosed: string;
  readonly notAllowedToClose: string;
  readonly missingPermission: string;
  readonly adminOnly: string;
  readonly guildOnly: string;
  readonly invalidTimezone: (value: string) => string;
  readonly configChannelSaved: (channelId: string) => string;
  readonly configRoleSaved: (roleId: string) => string;
  readonly configRoleCleared: string;
  readonly configAdminRoleSaved: (roleId: string) => string;
  readonly configAdminRoleCleared: string;
  readonly configTimezoneSaved: (timezone: string) => string;
  readonly configEmojiSaved: (label: string, emoji: string) => string;
  readonly configEmojiReset: (label: string, emoji: string) => string;
  readonly invalidEmoji: (value: string) => string;
  readonly configSummary: (parts: ConfigSummaryParts) => string;
  readonly notSet: string;
  readonly posted: (url: string) => string;
  readonly postedElsewhere: (channelId: string, url: string) => string;
  readonly timeNotUnderstood: string;
  readonly noTimeFound: string;
  readonly noPickupToEdit: string;
  readonly notAllowedToEditTime: string;
  readonly timeUpdated: (url: string) => string;
  readonly unexpectedError: string;
  readonly steamWatchChannelSaved: (channelId: string) => string;
  readonly steamWatchListEmpty: string;
  readonly steamWatchListEntry: (parts: SteamWatchListEntryParts) => string;
  readonly steamWatchPendingText: string;
  readonly steamWatchRemoved: (name: string) => string;
  readonly steamWatchNotFound: string;
  readonly steamReleasedContent: (name: string) => string;
  readonly steamPriceLabel: string;
  readonly valorantNotConfigured: string;
  readonly valorantUnauthorized: string;
  readonly valorantRateLimited: string;
  readonly valorantApiUnavailable: string;
  readonly riotIdProblem: Readonly<Record<RiotIdProblem, string>>;
  readonly invalidRiotId: (value: string, reason: string) => string;
  readonly riotAccountNotFound: (riotId: string) => string;
  readonly riotAccountLinked: (parts: RiotAccountParts) => string;
  readonly riotAccountTaken: (riotId: string, userId: string) => string;
  readonly riotAccountShown: (userId: string, parts: RiotAccountParts) => string;
  readonly riotAccountNotLinked: string;
  readonly riotAccountNotLinkedOther: (userId: string) => string;
  readonly riotAccountRefreshed: (parts: RiotAccountParts) => string;
  readonly riotAccountUnchanged: (parts: RiotAccountParts) => string;
  readonly riotAccountUnlinked: string;
  readonly valorantApiStatus: (parts: ValorantApiStatusParts) => string;
  readonly valorantProbeOk: (version: string) => string;
  readonly valorantProbeFailed: (reason: string) => string;
  readonly valorantNotBlocked: string;
  readonly valorantBlockedUntil: (timestamp: string) => string;
  readonly never: string;
  readonly eloRankLabel: string;
  readonly eloRankValue: (tier: string, rr: number) => string;
  readonly eloLastChangeLabel: string;
  readonly eloPeakLabel: string;
  readonly eloPeakValue: (tier: string, season: string) => string;
  readonly eloLeaderboardLabel: string;
  readonly eloRecord: (parts: EloRecordParts) => string;
  readonly eloNoHistory: string;
  /** Caption drawn over an unrated stretch of the chart. Kept to one short word. */
  readonly eloUnrated: string;
  /** Drawn across the chart when no match in the window carried a rank. */
  readonly eloUnratedOnly: string;
  readonly eloNoRankedData: (riotId: string) => string;
  readonly valorantRiotIdAdminOnly: string;
  readonly matchTitle: (map: string, outcome: string) => string;
  readonly matchOutcome: Readonly<Record<MatchOutcome, string>>;
  readonly matchHeadline: (parts: MatchHeadlineParts) => string;
  readonly matchYouLabel: (agent: string) => string;
  readonly matchYouValue: (parts: MatchStatParts) => string;
  readonly matchTeamLabel: (averageTier: string | null) => string;
  readonly matchEnemyLabel: (averageTier: string | null) => string;
  readonly matchNone: (riotId: string) => string;
  readonly wdInvalidServerId: (value: string) => string;
  readonly wdServerNotFound: (value: string) => string;
  readonly wdServerOffline: (value: string) => string;
  readonly wdRateLimited: string;
  readonly wdApiUnavailable: string;
  readonly wdPlayersLabel: string;
  readonly wdMapLabel: string;
  readonly wdSkyLabel: string;
  readonly wdRoundLabel: string;
  /** `since` is a rendered Discord timestamp, so this layer stays free of time logic. */
  readonly wdRoundValue: (duration: string, since: string) => string;
  readonly wdPassworded: string;
  readonly wdFooter: string;
  readonly wdJoinButton: string;
  /** Shown on the redirect page while the browser hands over to Steam. */
  readonly wdJoinOpening: string;
  readonly wdJoinUnavailable: string;
  readonly wdJoinKicker: string;
  readonly wdJoinOpenButton: string;
  readonly wdJoinBrowserHint: string;
  readonly wdJoinServerPage: string;
}

export interface MatchHeadlineParts {
  readonly score: string;
  readonly mode: string;
  /** A rendered Discord timestamp, so this layer stays free of time logic. */
  readonly when: string;
  readonly duration: string;
}

export interface MatchStatParts {
  readonly kda: string;
  readonly acs: number;
  readonly headshots: string;
}

export interface EloRecordParts {
  /** Ranked matches only — the ones the record and the net are measured over. */
  readonly matches: number;
  readonly wins: number;
  readonly losses: number;
  /** Already signed, e.g. `+164`. */
  readonly net: string;
  /** Matches in the same window that the account played with no rank. */
  readonly unrated: number;
}

export interface RiotAccountParts {
  readonly riotId: string;
  readonly region: string;
  readonly puuid: string;
  /** Preformatted Discord timestamp, so this layer stays free of time logic. */
  readonly linkedAt: string;
}

export interface ValorantApiStatusParts {
  readonly probe: string;
  readonly used: number;
  readonly limit: number;
  readonly waiting: number;
  readonly requests: number;
  readonly failures: number;
  readonly rateLimitHits: number;
  readonly lastRateLimited: string;
  readonly blocked: string;
}

export interface SteamWatchListEntryParts {
  readonly id: number;
  readonly name: string;
  readonly status: string;
}

export interface ConfigSummaryParts {
  readonly channel: string;
  readonly role: string;
  readonly cinemaChannel: string;
  readonly cinemaRole: string;
  readonly adminRole: string;
  readonly emojis: string;
  readonly timezone: string;
}

/** One decimal, as TMDB shows it: "7,8" in German, "7.8" in English. */
const formatScore = (locale: string, score: number): string =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(
    score,
  );

const formatVotes = (locale: string, votes: number): string =>
  new Intl.NumberFormat(locale).format(votes);

/** Hours and minutes, leaving out whichever is zero: "1 h 57 min", "2 h", "45 min". */
const formatRuntime = (minutes: number, hourUnit: string, minuteUnit: string): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 ? `${hours} ${hourUnit}` : null, rest > 0 ? `${rest} ${minuteUnit}` : null]
    .filter((part) => part !== null)
    .join(' ');
};

const deCinema: CinemaStrings = {
  marquee: '🎬 FILMABEND',
  untitled: 'Überraschungsfilm',
  curtainUp: '🍿 Vorhang auf!',
  showtime: 'Vorstellung',
  rating: (score, votes) =>
    `**${formatScore('de-DE', score)}**/10 auf TMDB · ${formatVotes('de-DE', votes)} ${votes === 1 ? 'Stimme' : 'Stimmen'}`,
  runtime: (minutes) => formatRuntime(minutes, 'Std.', 'Min.'),
  choice: { in: 'Ticket', out: 'Passe' },
  closeButton: 'Kasse schließen',
  openFooter: (screening) => `Vorstellung Nr. ${screening} · Ticket per Button lösen`,
  closedFooter: (screening) => `Vorstellung Nr. ${screening} · Kasse geschlossen`,
  calendarTitle: (guildName, feature) => {
    const title = feature === null ? 'Filmabend' : `Filmabend: ${feature}`;
    return guildName === null ? title : `${title} @ ${guildName}`;
  },
  movieNotFound:
    'Den verlinkten Film konnte ich auf TMDB nicht nachschlagen, deshalb zeige ich deinen Text so, wie du ihn geschrieben hast.',
  noShowtimeFound:
    'Ich habe keine Uhrzeit gefunden. Erkannt werden z. B. `20:30`, `20 Uhr`, `halb 9`, `in 90 Minuten`, `morgen 20:30`, `Sonntag 20 Uhr`. Mit `/cinema-time` kannst du die Vorstellung nachtragen.',
  noFallbackChannel:
    'Ich kann hier nicht schreiben und es ist kein Kino-Ausweich-Kanal gesetzt. Ein Admin kann ihn mit `/pickup-config kino-kanal` festlegen.',
  posted: (url) => `🎬 Vorhang auf — Filmabend angekündigt: ${url}`,
  postedElsewhere: (channelId, url) =>
    `Ich kann hier nicht schreiben — der Filmabend läuft in <#${channelId}>: ${url}`,
  noTimeFound:
    'Ich habe keine Uhrzeit gefunden und zeige deinen Text als Titel. Erkannt werden z. B. `20:30`, `20 Uhr`, `halb 9`, `in 90 Minuten`, `morgen 20:30`, `Sonntag 20 Uhr`. Mit `/cinema-time` kannst du die Vorstellung nachtragen.',
  noPickupToEdit: 'Hier läuft noch kein Filmabend, den ich ändern könnte.',
  timeUpdated: (url) => `Vorstellung verlegt: ${url}`,
  configChannelSaved: (channelId) => `Kino-Ausweich-Kanal ist jetzt <#${channelId}>.`,
  configRoleSaved: (roleId) => `Zum Filmabend wird jetzt <@&${roleId}> erwähnt.`,
  configRoleCleared: 'Zum Filmabend wird jetzt keine Rolle mehr erwähnt.',
};

const enCinema: CinemaStrings = {
  marquee: '🎬 MOVIE NIGHT',
  untitled: 'Mystery feature',
  curtainUp: '🍿 Curtain up!',
  showtime: 'Showtime',
  rating: (score, votes) =>
    `**${formatScore('en-US', score)}**/10 on TMDB · ${formatVotes('en-US', votes)} ${votes === 1 ? 'vote' : 'votes'}`,
  runtime: (minutes) => formatRuntime(minutes, 'h', 'min'),
  choice: { in: 'Ticket', out: 'Pass' },
  closeButton: 'Close box office',
  openFooter: (screening) => `Screening #${screening} · Grab a ticket below`,
  closedFooter: (screening) => `Screening #${screening} · Box office closed`,
  calendarTitle: (guildName, feature) => {
    const title = feature === null ? 'Movie night' : `Movie night: ${feature}`;
    return guildName === null ? title : `${title} @ ${guildName}`;
  },
  movieNotFound:
    'I could not look up the linked film on TMDB, so your text is shown as you wrote it.',
  noShowtimeFound:
    'I did not find a time in there. Recognised formats include `20:30`, `8pm`, `half past 8`, `in 90 minutes`, `tomorrow 8pm`, `sunday 8pm`. Use `/cinema-time` to add the showtime afterwards.',
  noFallbackChannel:
    'I cannot post here and no cinema fallback channel is configured. An admin can set one with `/pickup-config cinema-channel`.',
  posted: (url) => `🎬 Curtain up — movie night announced: ${url}`,
  postedElsewhere: (channelId, url) =>
    `I cannot post here, so the movie night is showing in <#${channelId}>: ${url}`,
  noTimeFound:
    'I did not find a time in there and will show your text as the title. Recognised formats include `20:30`, `8pm`, `half past 8`, `in 90 minutes`, `tomorrow 8pm`, `sunday 8pm`. Use `/cinema-time` to add the showtime afterwards.',
  noPickupToEdit: 'No movie night is showing here yet that I could change.',
  timeUpdated: (url) => `Showtime moved: ${url}`,
  configChannelSaved: (channelId) => `Cinema fallback channel is now <#${channelId}>.`,
  configRoleSaved: (roleId) => `Movie nights now mention <@&${roleId}>.`,
  configRoleCleared: 'Movie nights will not mention a role any more.',
};

const deNick: NickStrings = {
  invalidTrigger: (value, maxLength) =>
    `„${value}“ geht nicht als Name. Erlaubt sind Buchstaben, Ziffern und \`_\`, höchstens ${maxLength} Zeichen.`,
  personExists: (trigger) => `**${trigger}** gibt es schon.`,
  personAdded: (trigger) =>
    `**${trigger}** ist angelegt. Spitznamen kommen mit \`/add${trigger}\` dazu, danach funktioniert \`!${trigger}\` in Nachrichten.`,
  tooManyCommands:
    'Discord erlaubt nur 100 Befehle pro Server, und jede Person braucht vier davon. Entferne erst jemanden mit `/nick-person entfernen`.',
  registrationFailed: (trigger) =>
    `Ich konnte die Befehle für **${trigger}** nicht bei Discord anlegen. Bitte versuch es später noch einmal.`,
  personRemoved: (trigger) => `**${trigger}** und alle zugehörigen Spitznamen sind gelöscht.`,
  unknownPerson: (trigger) => `**${trigger}** kenne ich nicht.`,
  noPeople: 'Es ist noch niemand angelegt.',
  personEntry: (trigger, nicknames, userId) =>
    `- **${trigger}** · ${userId === null ? 'kein Account' : `<@${userId}>`} · ${nicknames} ${nicknames === 1 ? 'Spitzname' : 'Spitznamen'}`,
  accountLinked: (trigger, userId) =>
    `**${trigger}** ist jetzt <@${userId}> und wird bei \`!${trigger}\` gepingt.`,
  emptyNickname: 'Der Spitzname darf nicht leer sein.',
  nicknameAdded: (trigger, nickname) => `**${trigger}** heißt jetzt auch „${nickname}“.`,
  nicknameExists: (trigger, nickname) => `„${nickname}“ steht bei **${trigger}** schon.`,
  nicknameRemoved: (trigger, nickname) => `„${nickname}“ ist bei **${trigger}** gelöscht.`,
  nicknameNotFound: (trigger, nickname) => `„${nickname}“ steht bei **${trigger}** nicht.`,
  noNicknames: (trigger) =>
    `**${trigger}** hat noch keine Spitznamen. Leg einen mit \`/add${trigger}\` an.`,
  listHeading: (trigger, nicknames) => `Spitznamen von **${trigger}** (${nicknames}):`,
};

const de: Strings = {
  cinema: deCinema,
  nick: deNick,
  choice: { in: 'Dabei', later: 'Später', out: 'Raus' },
  closeButton: 'Schließen',
  calendarTitle: (guildName) =>
    guildName === null ? 'Gaming-Session' : `Gaming-Session @ ${guildName}`,
  calendarDetails: (messageUrl) => `Organisiert über Discord: ${messageUrl}`,
  calendarGoogleButton: 'GCal',
  calendarIcalButton: 'iCal',
  title: 'Pickup',
  noneYet: '—',
  moreNames: (count) => `… +${count} weitere`,
  startsAt: 'Start',
  organizer: 'Aufgerufen von',
  closedFooter: 'Geschlossen',
  openFooter: 'Klick einen Button, um zu antworten',
  noFallbackChannel:
    'Ich kann hier nicht schreiben und es ist kein Ausweich-Kanal gesetzt. Ein Admin kann ihn mit `/pickup-config kanal` festlegen.',
  channelUnavailable: 'Ich kann in diesem Kanal nicht schreiben. Bitte prüfe meine Berechtigungen.',
  pickupNotFound: 'Dieser Pickup existiert nicht mehr.',
  pickupAlreadyClosed: 'Dieser Pickup ist bereits geschlossen.',
  notAllowedToClose: 'Nur der Ersteller oder ein Admin kann diesen Pickup schließen.',
  missingPermission:
    'Dafür brauchst du die Berechtigung „Server verwalten“ oder die konfigurierte Admin-Rolle.',
  adminOnly:
    'Nur Mitglieder mit „Server verwalten“ (oder ein Power-User) können die Admin-Rolle ändern.',
  guildOnly: 'Dieser Befehl funktioniert nur auf einem Server.',
  invalidTimezone: (value) => `„${value}“ ist keine gültige Zeitzone. Beispiel: \`Europe/Berlin\`.`,
  configChannelSaved: (channelId) => `Ausweich-Kanal ist jetzt <#${channelId}>.`,
  configRoleSaved: (roleId) => `Erwähnte Rolle ist jetzt <@&${roleId}>.`,
  configRoleCleared: 'Es wird jetzt keine Rolle mehr erwähnt.',
  configAdminRoleSaved: (roleId) => `<@&${roleId}> darf jetzt die Config-Befehle nutzen.`,
  configAdminRoleCleared: 'Es ist keine Admin-Rolle mehr gesetzt.',
  configTimezoneSaved: (timezone) => `Zeitzone ist jetzt \`${timezone}\`.`,
  configEmojiSaved: (label, emoji) => `${emoji} wird jetzt für „${label}“ angezeigt.`,
  configEmojiReset: (label, emoji) => `„${label}“ nutzt wieder das Standard-Emoji ${emoji}.`,
  invalidEmoji: (value) =>
    `„${value}“ sieht nicht nach einem Emoji aus. Nutze ein Unicode-Emoji oder ein Server-Emoji wie \`<:name:123456789012345678>\`.`,
  configSummary: (parts) =>
    `**Ausweich-Kanal:** ${parts.channel}\n**Rolle:** ${parts.role}\n**Kino-Ausweich-Kanal:** ${parts.cinemaChannel}\n**Kino-Rolle:** ${parts.cinemaRole}\n**Admin-Rolle:** ${parts.adminRole}\n**Emojis:** ${parts.emojis}\n**Zeitzone:** \`${parts.timezone}\``,
  notSet: 'nicht gesetzt',
  posted: (url) => `Pickup gepostet: ${url}`,
  postedElsewhere: (channelId, url) =>
    `Ich kann hier nicht schreiben — der Pickup ist in <#${channelId}> gelandet: ${url}`,
  timeNotUnderstood:
    'Die Zeit habe ich nicht verstanden und zeige sie unverändert an. Verstanden werden z. B. `20:30`, `20 Uhr`, `halb 9`, `viertel vor 9`, `in 90 Minuten`, `morgen 20:30`, `Sonntag 20 Uhr`.',
  noTimeFound:
    'Ich habe keine Uhrzeit gefunden und zeige deinen Text als Notiz. Erkannt werden z. B. `20:30`, `20 Uhr`, `halb 9`, `viertel vor 9`, `in 90 Minuten`, `morgen 20:30`, `Sonntag 20 Uhr`. Mit `/valo-time` kannst du die Zeit nachtragen.',
  noPickupToEdit: 'Hier wurde noch kein Pickup gepostet, den ich ändern könnte.',
  notAllowedToEditTime:
    'Nur der Ersteller, ein Admin oder die konfigurierte Admin-Rolle kann die Zeit ändern.',
  timeUpdated: (url) => `Zeit geändert: ${url}`,
  unexpectedError: 'Da ist etwas schiefgelaufen. Bitte versuch es noch einmal.',
  steamWatchChannelSaved: (channelId) => `Steam-Release-Kanal ist jetzt <#${channelId}>.`,
  steamWatchListEmpty: 'Gerade wird kein Spiel beobachtet.',
  steamWatchListEntry: (parts) => `**${parts.name}** (#${parts.id}) — ${parts.status}`,
  steamWatchPendingText: 'noch kein Datum bekannt',
  steamWatchRemoved: (name) => `**${name}** wird nicht mehr beobachtet.`,
  steamWatchNotFound: 'Dazu habe ich keinen beobachteten Eintrag gefunden.',
  steamReleasedContent: (name) => `🎮 **${name}** ist jetzt verfügbar!`,
  steamPriceLabel: 'Preis',
  valorantNotConfigured:
    'Für diesen Bot ist kein Valorant-API-Schlüssel hinterlegt. Ein Admin muss `VALORANT_API_KEY` setzen.',
  valorantUnauthorized:
    'Die Valorant-API hat den Schlüssel abgelehnt. Ein Admin sollte `VALORANT_API_KEY` prüfen.',
  valorantRateLimited:
    'Das Limit der Valorant-API ist gerade erschöpft. Bitte versuch es in einer Minute noch einmal.',
  valorantApiUnavailable:
    'Die Valorant-API antwortet gerade nicht. Bitte versuch es später noch einmal.',
  riotIdProblem: {
    'missing-tag': 'es fehlt das `#` mit dem Tag',
    'empty-name': 'vor dem `#` steht kein Name',
    'name-too-long': 'der Name ist länger als 16 Zeichen',
    'invalid-tag': 'der Tag muss aus 3 bis 5 Buchstaben oder Ziffern bestehen',
  },
  invalidRiotId: (value, reason) =>
    `„${value}“ ist keine gültige Riot-ID: ${reason}. Beispiel: \`Name#EUW\`.`,
  riotAccountNotFound: (riotId) =>
    `Riot kennt **${riotId}** nicht. Achte auf Groß-/Kleinschreibung und den richtigen Tag.`,
  riotAccountLinked: (parts) =>
    `Verknüpft mit **${parts.riotId}** (Region \`${parts.region}\`).\nPUUID: \`${parts.puuid}\``,
  riotAccountTaken: (riotId, userId) => `**${riotId}** ist bereits mit <@${userId}> verknüpft.`,
  riotAccountShown: (userId, parts) =>
    `<@${userId}> → **${parts.riotId}** (Region \`${parts.region}\`)\nVerknüpft seit ${parts.linkedAt}\nPUUID: \`${parts.puuid}\``,
  riotAccountNotLinked: 'Du hast noch keine Riot-ID hinterlegt. Nutze `/valo-account verknüpfen`.',
  riotAccountNotLinkedOther: (userId) => `<@${userId}> hat noch keine Riot-ID hinterlegt.`,
  riotAccountRefreshed: (parts) =>
    `Aktualisiert: du heißt jetzt **${parts.riotId}** (Region \`${parts.region}\`).`,
  riotAccountUnchanged: (parts) =>
    `Alles aktuell: **${parts.riotId}** (Region \`${parts.region}\`).`,
  riotAccountUnlinked: 'Deine Riot-ID ist nicht mehr hinterlegt.',
  valorantApiStatus: (parts) =>
    [
      `**Valorant-API:** ${parts.probe}`,
      `**Limit:** ${parts.used}/${parts.limit} in der letzten Minute, ${parts.waiting} wartend`,
      `**Gesperrt:** ${parts.blocked}`,
      `**Gesamt:** ${parts.requests} Anfragen, ${parts.failures} Fehler, ${parts.rateLimitHits}× 429`,
      `**Letztes 429:** ${parts.lastRateLimited}`,
    ].join('\n'),
  valorantProbeOk: (version) => `✅ erreichbar (Spielversion \`${version}\`)`,
  valorantProbeFailed: (reason) => `⚠️ ${reason}`,
  valorantNotBlocked: 'nein',
  valorantBlockedUntil: (timestamp) => `ja, bis ${timestamp}`,
  never: 'nie',
  eloRankLabel: 'Rang',
  eloRankValue: (tier, rr) => `${tier} · ${rr} RR`,
  eloLastChangeLabel: 'Letztes Match',
  eloPeakLabel: 'Bestwert',
  eloPeakValue: (tier, season) => `${tier} (${season})`,
  eloLeaderboardLabel: 'Leaderboard',
  eloRecord: (parts) =>
    `${parts.matches} Matches · ${parts.wins}S ${parts.losses}N · ${parts.net} Elo${
      parts.unrated === 0 ? '' : ` · ${parts.unrated} ohne Wertung`
    }`,
  eloNoHistory: 'keine gewerteten Matches gefunden',
  eloUnrated: 'ohne Wertung',
  eloUnratedOnly: 'in diesem Zeitraum ohne Wertung',
  eloNoRankedData: (riotId) =>
    `Für **${riotId}** liegen keine Ranglisten-Daten vor. Vielleicht wurde die Platzierung noch nicht gespielt.`,
  valorantRiotIdAdminOnly:
    'Eine fremde Riot-ID darf nur abfragen, wer die Config-Befehle nutzen darf. Ohne Angabe nutzt der Befehl deine eigene verknüpfte Riot-ID.',
  matchTitle: (map, outcome) => `${map} · ${outcome}`,
  matchOutcome: { win: 'Sieg', loss: 'Niederlage', draw: 'Unentschieden' },
  matchHeadline: (parts) =>
    `**${parts.score}** · ${parts.mode} · ${parts.when} · ${parts.duration}`,
  matchYouLabel: (agent) => `Deine Leistung (${agent})`,
  matchYouValue: (parts) => `**${parts.kda}** · ${parts.acs} ACS · ${parts.headshots} Kopftreffer`,
  matchTeamLabel: (averageTier) =>
    averageTier === null ? 'Dein Team' : `Dein Team · Ø ${averageTier}`,
  matchEnemyLabel: (averageTier) => (averageTier === null ? 'Gegner' : `Gegner · Ø ${averageTier}`),
  matchNone: (riotId) => `Für **${riotId}** habe ich kein letztes Match gefunden.`,
  wdInvalidServerId: (value) =>
    `„${value}“ ist keine gültige Server-ID. Erwartet wird der Join-Code eines Community-Servers, eine GUID wie \`91052133-1e18-4af8-b54e-499ab279f446\`.`,
  wdServerNotFound: (value) => `Zu \`${value}\` kennt wardogserverlist.com keinen Server.`,
  wdServerOffline: (value) => `Der Server \`${value}\` ist gerade nicht online.`,
  wdRateLimited:
    'wardogserverlist.com hat gerade zu viele Anfragen bekommen. Bitte versuch es gleich noch einmal.',
  wdApiUnavailable:
    'wardogserverlist.com antwortet gerade nicht. Bitte versuch es später noch einmal.',
  wdPlayersLabel: 'Spieler',
  wdMapLabel: 'Karte',
  wdSkyLabel: 'Wetter',
  wdRoundLabel: 'Runde läuft seit',
  wdRoundValue: (duration, since) => `${duration} (seit ${since})`,
  wdPassworded: '🔒 Passwort',
  wdFooter: 'wardogserverlist.com',
  wdJoinButton: 'Beitreten',
  wdJoinOpening: 'Steam wird geöffnet …',
  wdJoinUnavailable: 'Dem Server kann man gerade nicht beitreten. Vielleicht ist er offline.',
  wdJoinKicker: 'Über Steam beitreten',
  wdJoinOpenButton: 'In Steam öffnen',
  wdJoinBrowserHint:
    'Fragt dein Browser nach, wähle „Öffnen“. Steam muss laufen und angemeldet sein.',
  wdJoinServerPage: 'Serverseite',
};

const enNick: NickStrings = {
  invalidTrigger: (value, maxLength) =>
    `"${value}" does not work as a name. Use letters, digits and \`_\`, at most ${maxLength} characters.`,
  personExists: (trigger) => `**${trigger}** already exists.`,
  personAdded: (trigger) =>
    `**${trigger}** is set up. Add nicknames with \`/add${trigger}\`; after that, \`!${trigger}\` works in messages.`,
  tooManyCommands:
    'Discord allows only 100 commands per server, and each person needs four of them. Remove someone with `/nick-person remove` first.',
  registrationFailed: (trigger) =>
    `I could not register the commands for **${trigger}** with Discord. Please try again later.`,
  personRemoved: (trigger) => `**${trigger}** and all their nicknames are deleted.`,
  unknownPerson: (trigger) => `I do not know **${trigger}**.`,
  noPeople: 'Nobody has been set up yet.',
  personEntry: (trigger, nicknames, userId) =>
    `- **${trigger}** · ${userId === null ? 'no account' : `<@${userId}>`} · ${nicknames} ${nicknames === 1 ? 'nickname' : 'nicknames'}`,
  accountLinked: (trigger, userId) =>
    `**${trigger}** is now <@${userId}>, who gets pinged on \`!${trigger}\`.`,
  emptyNickname: 'The nickname cannot be empty.',
  nicknameAdded: (trigger, nickname) => `**${trigger}** is now also called "${nickname}".`,
  nicknameExists: (trigger, nickname) => `**${trigger}** already has "${nickname}".`,
  nicknameRemoved: (trigger, nickname) => `Deleted "${nickname}" from **${trigger}**.`,
  nicknameNotFound: (trigger, nickname) => `**${trigger}** has no nickname "${nickname}".`,
  noNicknames: (trigger) => `**${trigger}** has no nicknames yet. Add one with \`/add${trigger}\`.`,
  listHeading: (trigger, nicknames) => `Nicknames of **${trigger}** (${nicknames}):`,
};

const en: Strings = {
  cinema: enCinema,
  nick: enNick,
  choice: { in: 'In', later: 'Later', out: 'Out' },
  closeButton: 'Close',
  calendarTitle: (guildName) =>
    guildName === null ? 'Gaming session' : `Gaming session @ ${guildName}`,
  calendarDetails: (messageUrl) => `Organised via Discord: ${messageUrl}`,
  calendarGoogleButton: 'GCal',
  calendarIcalButton: 'iCal',
  title: 'Pickup',
  noneYet: '—',
  moreNames: (count) => `… +${count} more`,
  startsAt: 'Starts',
  organizer: 'Called by',
  closedFooter: 'Closed',
  openFooter: 'Click a button to respond',
  noFallbackChannel:
    'I cannot post here and no fallback channel is configured. An admin can set one with `/pickup-config channel`.',
  channelUnavailable: 'I cannot post in that channel. Please check my permissions.',
  pickupNotFound: 'This pickup no longer exists.',
  pickupAlreadyClosed: 'This pickup is already closed.',
  notAllowedToClose: 'Only the creator or an admin can close this pickup.',
  missingPermission: 'You need the Manage Server permission or the configured admin role for that.',
  adminOnly: 'Only members with Manage Server (or a power user) can change the admin role.',
  guildOnly: 'This command only works inside a server.',
  invalidTimezone: (value) => `"${value}" is not a valid time zone. Example: \`Europe/Berlin\`.`,
  configChannelSaved: (channelId) => `Fallback channel is now <#${channelId}>.`,
  configRoleSaved: (roleId) => `Mentioned role is now <@&${roleId}>.`,
  configRoleCleared: 'No role will be mentioned any more.',
  configAdminRoleSaved: (roleId) => `<@&${roleId}> may now use the config commands.`,
  configAdminRoleCleared: 'No admin role is set any more.',
  configTimezoneSaved: (timezone) => `Time zone is now \`${timezone}\`.`,
  configEmojiSaved: (label, emoji) => `${emoji} is now shown for "${label}".`,
  configEmojiReset: (label, emoji) => `"${label}" is back to its default emoji ${emoji}.`,
  invalidEmoji: (value) =>
    `"${value}" does not look like an emoji. Use a unicode emoji or a server emoji such as \`<:name:123456789012345678>\`.`,
  configSummary: (parts) =>
    `**Fallback channel:** ${parts.channel}\n**Role:** ${parts.role}\n**Cinema fallback channel:** ${parts.cinemaChannel}\n**Cinema role:** ${parts.cinemaRole}\n**Admin role:** ${parts.adminRole}\n**Emojis:** ${parts.emojis}\n**Time zone:** \`${parts.timezone}\``,
  notSet: 'not set',
  posted: (url) => `Pickup posted: ${url}`,
  postedElsewhere: (channelId, url) =>
    `I cannot post here, so the pickup went to <#${channelId}>: ${url}`,
  timeNotUnderstood:
    'I could not read that time and will show it as written. Understood formats include `20:30`, `8pm`, `half past 8`, `in 90 minutes`, `tomorrow 8pm`, `sunday 8pm`.',
  noTimeFound:
    'I did not find a time in there and will show your text as a note. Recognised formats include `20:30`, `8pm`, `half past 8`, `in 90 minutes`, `tomorrow 8pm`, `sunday 8pm`. Use `/valo-time` to add one afterwards.',
  noPickupToEdit: 'No pickup has been posted here yet that I could change.',
  notAllowedToEditTime:
    'Only the creator, an admin or the configured admin role can change the time.',
  timeUpdated: (url) => `Time changed: ${url}`,
  unexpectedError: 'Something went wrong. Please try again.',
  steamWatchChannelSaved: (channelId) => `Steam release channel is now <#${channelId}>.`,
  steamWatchListEmpty: 'No games are currently being watched.',
  steamWatchListEntry: (parts) => `**${parts.name}** (#${parts.id}) — ${parts.status}`,
  steamWatchPendingText: 'no date yet',
  steamWatchRemoved: (name) => `**${name}** is no longer being watched.`,
  steamWatchNotFound: 'Could not find a watched entry for that.',
  steamReleasedContent: (name) => `🎮 **${name}** is now available!`,
  steamPriceLabel: 'Price',
  valorantNotConfigured:
    'No Valorant API key is configured for this bot. An admin needs to set `VALORANT_API_KEY`.',
  valorantUnauthorized:
    'The Valorant API rejected the key. An admin should check `VALORANT_API_KEY`.',
  valorantRateLimited: 'The Valorant API rate limit is exhausted. Please try again in a minute.',
  valorantApiUnavailable: 'The Valorant API is not responding right now. Please try again later.',
  riotIdProblem: {
    'missing-tag': 'the `#` and tag are missing',
    'empty-name': 'there is no name before the `#`',
    'name-too-long': 'the name is longer than 16 characters',
    'invalid-tag': 'the tag must be 3 to 5 letters or digits',
  },
  invalidRiotId: (value, reason) =>
    `"${value}" is not a valid Riot ID: ${reason}. Example: \`Name#EUW\`.`,
  riotAccountNotFound: (riotId) => `Riot does not know **${riotId}**. Check the spelling and tag.`,
  riotAccountLinked: (parts) =>
    `Linked to **${parts.riotId}** (region \`${parts.region}\`).\nPUUID: \`${parts.puuid}\``,
  riotAccountTaken: (riotId, userId) => `**${riotId}** is already linked by <@${userId}>.`,
  riotAccountShown: (userId, parts) =>
    `<@${userId}> → **${parts.riotId}** (region \`${parts.region}\`)\nLinked since ${parts.linkedAt}\nPUUID: \`${parts.puuid}\``,
  riotAccountNotLinked: 'You have not linked a Riot ID yet. Use `/valo-account link`.',
  riotAccountNotLinkedOther: (userId) => `<@${userId}> has not linked a Riot ID yet.`,
  riotAccountRefreshed: (parts) =>
    `Updated: you are now **${parts.riotId}** (region \`${parts.region}\`).`,
  riotAccountUnchanged: (parts) =>
    `Already up to date: **${parts.riotId}** (region \`${parts.region}\`).`,
  riotAccountUnlinked: 'Your Riot ID is no longer stored.',
  valorantApiStatus: (parts) =>
    [
      `**Valorant API:** ${parts.probe}`,
      `**Limit:** ${parts.used}/${parts.limit} in the last minute, ${parts.waiting} waiting`,
      `**Blocked:** ${parts.blocked}`,
      `**Totals:** ${parts.requests} requests, ${parts.failures} failures, ${parts.rateLimitHits}× 429`,
      `**Last 429:** ${parts.lastRateLimited}`,
    ].join('\n'),
  valorantProbeOk: (version) => `✅ reachable (game version \`${version}\`)`,
  valorantProbeFailed: (reason) => `⚠️ ${reason}`,
  valorantNotBlocked: 'no',
  valorantBlockedUntil: (timestamp) => `yes, until ${timestamp}`,
  never: 'never',
  eloRankLabel: 'Rank',
  eloRankValue: (tier, rr) => `${tier} · ${rr} RR`,
  eloLastChangeLabel: 'Last match',
  eloPeakLabel: 'Peak',
  eloPeakValue: (tier, season) => `${tier} (${season})`,
  eloLeaderboardLabel: 'Leaderboard',
  eloRecord: (parts) =>
    `${parts.matches} matches · ${parts.wins}W ${parts.losses}L · ${parts.net} elo${
      parts.unrated === 0 ? '' : ` · ${parts.unrated} unrated`
    }`,
  eloNoHistory: 'no ranked matches found',
  eloUnrated: 'unrated',
  eloUnratedOnly: 'unrated across this window',
  eloNoRankedData: (riotId) =>
    `No ranked data for **${riotId}**. They may not have played placements yet.`,
  valorantRiotIdAdminOnly:
    'Only members who may use the config commands can look up someone else. Without the option this command uses your own linked Riot ID.',
  matchTitle: (map, outcome) => `${map} · ${outcome}`,
  matchOutcome: { win: 'Win', loss: 'Loss', draw: 'Draw' },
  matchHeadline: (parts) =>
    `**${parts.score}** · ${parts.mode} · ${parts.when} · ${parts.duration}`,
  matchYouLabel: (agent) => `Your game (${agent})`,
  matchYouValue: (parts) => `**${parts.kda}** · ${parts.acs} ACS · ${parts.headshots} headshots`,
  matchTeamLabel: (averageTier) =>
    averageTier === null ? 'Your team' : `Your team · avg ${averageTier}`,
  matchEnemyLabel: (averageTier) =>
    averageTier === null ? 'Enemy team' : `Enemy team · avg ${averageTier}`,
  matchNone: (riotId) => `I could not find a recent match for **${riotId}**.`,
  wdInvalidServerId: (value) =>
    `"${value}" is not a valid server id. Use a community server's join code, a GUID such as \`91052133-1e18-4af8-b54e-499ab279f446\`.`,
  wdServerNotFound: (value) => `wardogserverlist.com does not know a server for \`${value}\`.`,
  wdServerOffline: (value) => `The server \`${value}\` is not online right now.`,
  wdRateLimited: 'wardogserverlist.com is getting too many requests. Please try again shortly.',
  wdApiUnavailable: 'wardogserverlist.com is not responding right now. Please try again later.',
  wdPlayersLabel: 'Players',
  wdMapLabel: 'Map',
  wdSkyLabel: 'Sky',
  wdRoundLabel: 'Round running for',
  wdRoundValue: (duration, since) => `${duration} (since ${since})`,
  wdPassworded: '🔒 Password',
  wdFooter: 'wardogserverlist.com',
  wdJoinButton: 'Join',
  wdJoinOpening: 'Opening Steam …',
  wdJoinUnavailable: 'The server cannot be joined right now. It may be offline.',
  wdJoinKicker: 'Join via Steam',
  wdJoinOpenButton: 'Open in Steam',
  wdJoinBrowserHint: 'If your browser asks, choose Open. Steam needs to be running and signed in.',
  wdJoinServerPage: 'Server page',
};

export const STRINGS: Readonly<Record<AppLocale, Strings>> = { de, en };

export const stringsFor = (locale: AppLocale): Strings => STRINGS[locale];

/** The call and time-change replies for one theme. */
export const callStringsFor = (strings: Strings, theme: PickupTheme): PickupCallStrings =>
  theme === 'cinema' ? strings.cinema : strings;
