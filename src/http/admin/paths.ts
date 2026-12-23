/**
 * The console lives at the root of the bot's `/pickup` prefix, the one path a
 * reverse proxy forwards, so it needs no routing of its own on the proxy.
 */
export const ADMIN_BASE_PATH = '/pickup';

export const loginPath = (): string => `${ADMIN_BASE_PATH}/login`;
export const logoutPath = (): string => `${ADMIN_BASE_PATH}/logout`;
export const guildPath = (guildId: string): string => `${ADMIN_BASE_PATH}/guilds/${guildId}`;
export const steamWatchRemovePath = (guildId: string, watchId: number): string =>
  `${guildPath(guildId)}/steam-watches/${watchId}/remove`;
export const nicknamesPath = (guildId: string): string => `${guildPath(guildId)}/nicknames`;
export const nickPeoplePath = (guildId: string): string => `${nicknamesPath(guildId)}/people`;

/** What can be posted about one person, as the end of the path. */
export type NickPersonAction = 'account' | 'remove' | 'nicknames' | 'nicknames/remove';

export const nickPersonPath = (
  guildId: string,
  personId: number,
  action: NickPersonAction,
): string => `${nickPeoplePath(guildId)}/${personId}/${action}`;

const SNOWFLAKE = String.raw`\d{17,20}`;

export const INDEX_PATTERN = /^\/pickup\/?$/;
export const LOGIN_PATTERN = /^\/pickup\/login$/;
export const LOGOUT_PATTERN = /^\/pickup\/logout$/;
export const GUILD_PATTERN = new RegExp(String.raw`^\/pickup\/guilds\/(${SNOWFLAKE})$`);
export const STEAM_WATCH_REMOVE_PATTERN = new RegExp(
  String.raw`^\/pickup\/guilds\/(${SNOWFLAKE})\/steam-watches\/(\d+)\/remove$`,
);
export const NICKNAMES_PATTERN = new RegExp(
  String.raw`^\/pickup\/guilds\/(${SNOWFLAKE})\/nicknames$`,
);
export const NICK_PEOPLE_PATTERN = new RegExp(
  String.raw`^\/pickup\/guilds\/(${SNOWFLAKE})\/nicknames\/people$`,
);
/** Everything forms on the nicknames tab post to. */
export const NICK_FORM_PATTERN = new RegExp(
  String.raw`^\/pickup\/guilds\/(${SNOWFLAKE})\/nicknames\/people(?:\/.*)?$`,
);
export const nickPersonPattern = (action: NickPersonAction): RegExp =>
  new RegExp(String.raw`^\/pickup\/guilds\/(${SNOWFLAKE})\/nicknames\/people\/(\d+)\/${action}$`);
