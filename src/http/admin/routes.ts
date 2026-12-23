import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { NicknameBook } from '../../app/nicknameBook.ts';
import { withTransaction } from '../../db/database.ts';
import type { AdminSessionRepository } from '../../db/repositories/adminSessionRepository.ts';
import type { GuildSettingsRepository } from '../../db/repositories/guildSettingsRepository.ts';
import type { SteamWatchRepository } from '../../db/repositories/steamWatchRepository.ts';
import type { AccountLookup } from '../../discord/accountLookup.ts';
import type { GuildDirectory } from '../../discord/guildDirectory.ts';
import type { NickPeople } from '../../discord/nickPeople.ts';
import { PICKUP_CHOICES } from '../../domain/pickupChoice.ts';
import { verifyPassword } from '../../lib/password.ts';
import type { Logger } from '../../logger.ts';
import type { HttpRequest, HttpResponse, HttpRoute } from '../types.ts';
import { serializeCookie } from './cookies.ts';
import {
  createGate,
  html,
  redirect,
  SESSION_COOKIE,
  sameText,
  sha256,
  type Visitor,
} from './gate.ts';
import { clientAddress, type LoginThrottle } from './loginThrottle.ts';
import { nicknameRoutes } from './nicknameRoutes.ts';
import { guildPage, loginPage, serverListPage } from './pages.ts';
import {
  ADMIN_BASE_PATH,
  GUILD_PATTERN,
  guildPath,
  INDEX_PATTERN,
  LOGIN_PATTERN,
  LOGOUT_PATTERN,
  loginPath,
  STEAM_WATCH_REMOVE_PATTERN,
} from './paths.ts';
import { draftFromSettings, type EditableSettings, parseSettingsForm } from './settingsForm.ts';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AdminCredentials {
  readonly username: string;
  /** An scrypt hash as produced by `pnpm hash-password`. */
  readonly passwordHash: string;
}

export interface AdminConsoleDeps {
  readonly db: DatabaseSync;
  readonly settings: GuildSettingsRepository;
  readonly steamWatches: SteamWatchRepository;
  readonly nicknames: NicknameBook;
  readonly people: NickPeople;
  readonly accounts: AccountLookup;
  readonly sessions: AdminSessionRepository;
  readonly directory: GuildDirectory;
  readonly credentials: AdminCredentials;
  /** The public origin, e.g. `https://e.cthia.net`. Forms must come from it. */
  readonly publicBaseUrl: string;
  readonly throttle: LoginThrottle;
  readonly logger: Logger;
  readonly now: () => number;
}

const TIME_ZONES: readonly string[] = Intl.supportedValuesOf('timeZone');

export const adminConsoleRoutes = (deps: AdminConsoleDeps): readonly HttpRoute[] => {
  const secure = new URL(deps.publicBaseUrl).protocol === 'https:';
  const gate = createGate(deps);
  const { visitor, fromThisSite, csrfValid, crossSitePage } = gate;

  const sessionCookie = (value: string, maxAgeMs: number): string =>
    serializeCookie(SESSION_COOKIE, value, {
      path: ADMIN_BASE_PATH,
      maxAge: Math.floor(maxAgeMs / 1000),
      secure,
    });

  const writeSettings = (guildId: string, settings: EditableSettings): void => {
    withTransaction(deps.db, () => {
      deps.settings.setPickupChannel(guildId, settings.pickupChannelId);
      deps.settings.setMentionRole(guildId, settings.mentionRoleId);
      deps.settings.setCinemaChannel(guildId, settings.cinemaChannelId);
      deps.settings.setCinemaRole(guildId, settings.cinemaRoleId);
      deps.settings.setConfigRole(guildId, settings.configRoleId);
      deps.settings.setSteamWatchChannel(guildId, settings.steamWatchChannelId);
      deps.settings.setTimezone(guildId, settings.timezone);
      for (const choice of PICKUP_CHOICES) {
        deps.settings.setChoiceEmoji(guildId, choice, settings.emojis[choice]);
      }
    });
  };

  const logIn = async (request: HttpRequest, who: Visitor): Promise<HttpResponse> => {
    if (!fromThisSite(request)) {
      return crossSitePage(who);
    }

    const client = clientAddress(request.headers['x-forwarded-for'], request.remoteAddress);
    const form = new URLSearchParams(request.body);
    const username = form.get('username') ?? '';

    if (deps.throttle.isBlocked(client)) {
      deps.logger.warn({ client }, 'admin login throttled');
      return html(
        429,
        loginPage({
          locale: who.locale,
          strings: who.strings,
          username,
          error: who.strings.loginThrottled,
        }),
        { 'Retry-After': '900' },
      );
    }

    // Both checks always run, so a wrong username takes as long as a wrong password.
    const usernameOk = sameText(username, deps.credentials.username);
    const passwordOk = await verifyPassword(
      form.get('password') ?? '',
      deps.credentials.passwordHash,
    );

    if (!usernameOk || !passwordOk) {
      deps.throttle.recordFailure(client);
      deps.logger.warn({ client }, 'admin login failed');
      return html(
        401,
        loginPage({
          locale: who.locale,
          strings: who.strings,
          username,
          error: who.strings.loginFailed,
        }),
      );
    }

    deps.throttle.reset(client);
    const now = deps.now();
    deps.sessions.pruneExpired(now);

    const token = randomBytes(32).toString('base64url');
    deps.sessions.create({
      tokenHash: sha256(token),
      csrfToken: randomBytes(24).toString('base64url'),
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
    });
    deps.logger.info({ client }, 'admin logged in');

    return redirect(`${ADMIN_BASE_PATH}/`, { 'Set-Cookie': sessionCookie(token, SESSION_TTL_MS) });
  };

  const index: HttpRoute = {
    methods: ['GET', 'HEAD'],
    pattern: INDEX_PATTERN,
    handle: (_match, request) => {
      if (request.pathname !== `${ADMIN_BASE_PATH}/`) {
        return redirect(`${ADMIN_BASE_PATH}/`);
      }
      const who = visitor(request);
      if (who.session === undefined) {
        return redirect(loginPath());
      }
      return html(
        200,
        serverListPage({
          locale: who.locale,
          strings: who.strings,
          csrfToken: who.session.csrfToken,
          guilds: deps.directory.list(),
        }),
      );
    },
  };

  const login: HttpRoute = {
    methods: ['GET', 'HEAD', 'POST'],
    pattern: LOGIN_PATTERN,
    handle: (_match, request) => {
      const who = visitor(request);
      if (request.method === 'POST') {
        return logIn(request, who);
      }
      if (who.session !== undefined) {
        return redirect(`${ADMIN_BASE_PATH}/`);
      }
      return html(200, loginPage({ locale: who.locale, strings: who.strings }));
    },
  };

  const logout: HttpRoute = {
    methods: ['POST'],
    pattern: LOGOUT_PATTERN,
    handle: (_match, request) => {
      const who = visitor(request);
      if (who.session === undefined) {
        return redirect(loginPath(), { 'Set-Cookie': sessionCookie('', 0) });
      }
      if (!fromThisSite(request) || !csrfValid(new URLSearchParams(request.body), who.session)) {
        return crossSitePage(who);
      }
      deps.sessions.remove(who.session.tokenHash);
      deps.logger.info('admin logged out');
      return redirect(loginPath(), { 'Set-Cookie': sessionCookie('', 0) });
    },
  };

  const guild = gate.guildRoute(
    ['GET', 'HEAD', 'POST'],
    GUILD_PATTERN,
    ({ request, form, guild: detail, locale, strings, csrfToken }) => {
      const guildId = detail.id;
      const current = deps.settings.get(guildId);
      const formatter = new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: current.timezone,
      });
      const page = (
        overrides: Pick<Parameters<typeof guildPage>[0], 'draft' | 'problems'> & {
          notice?: 'saved' | 'watchRemoved';
        },
      ): string =>
        guildPage({
          locale,
          strings,
          csrfToken,
          guild: detail,
          watches: deps.steamWatches.listByGuild(guildId),
          timeZones: TIME_ZONES,
          formatDate: (epochMilliseconds) => formatter.format(epochMilliseconds),
          ...overrides,
        });

      if (request.method !== 'POST') {
        const saved = request.query.get('saved') === '1';
        const removed = request.query.get('removed') === '1';
        return html(
          200,
          page({
            draft: draftFromSettings(current),
            problems: new Map(),
            ...(saved ? { notice: 'saved' } : removed ? { notice: 'watchRemoved' } : {}),
          }),
        );
      }

      const parsed = parseSettingsForm(form, detail, current);
      if (!parsed.ok) {
        return html(400, page({ draft: parsed.draft, problems: parsed.problems }));
      }

      writeSettings(guildId, parsed.settings);
      deps.logger.info({ guildId, settings: parsed.settings }, 'settings changed in web console');
      return redirect(`${guildPath(guildId)}?saved=1`);
    },
  );

  const removeSteamWatch = gate.guildRoute(
    ['POST'],
    STEAM_WATCH_REMOVE_PATTERN,
    ({ match, guild: { id: guildId } }) => {
      const watchId = Number(match[2]);
      if (deps.steamWatches.removeForGuild(guildId, watchId)) {
        deps.logger.info({ guildId, watchId }, 'steam watch removed in web console');
      }
      return redirect(`${guildPath(guildId)}?removed=1`);
    },
  );

  return [index, login, logout, guild, removeSteamWatch, ...nicknameRoutes({ ...deps, gate })];
};
