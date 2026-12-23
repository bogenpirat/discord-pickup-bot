import { createHash, timingSafeEqual } from 'node:crypto';
import type {
  AdminSession,
  AdminSessionRepository,
} from '../../db/repositories/adminSessionRepository.ts';
import type { DirectoryGuildDetail, GuildDirectory } from '../../discord/guildDirectory.ts';
import { type AppLocale, resolveLocale } from '../../ui/strings.ts';
import type { HttpRequest, HttpResponse, HttpRoute } from '../types.ts';
import { parseCookies } from './cookies.ts';
import { CONSOLE_CSP, messagePage } from './pages.ts';
import { loginPath } from './paths.ts';
import { type ConsoleStrings, consoleStringsFor } from './strings.ts';

export const SESSION_COOKIE = 'pickup_session';

const BASE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'same-origin',
};

export const html = (
  status: number,
  body: string,
  headers: Readonly<Record<string, string>> = {},
): HttpResponse => ({
  status,
  headers: {
    ...BASE_HEADERS,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': CONSOLE_CSP,
    ...headers,
  },
  body,
});

/** 303 so a browser follows a form post with a plain GET, and a reload never re-posts. */
export const redirect = (
  location: string,
  headers: Readonly<Record<string, string>> = {},
): HttpResponse => ({
  status: 303,
  headers: { ...BASE_HEADERS, Location: location, ...headers },
  body: '',
});

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

/** Equal-length digests, so the comparison takes the same time whatever was typed. */
export const sameText = (a: string, b: string): boolean =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export interface Visitor {
  readonly locale: AppLocale;
  readonly strings: ConsoleStrings;
  readonly session: AdminSession | undefined;
}

/** A request about one server, from someone who is signed in. */
export interface GuildRequest {
  readonly match: RegExpExecArray;
  readonly request: HttpRequest;
  /** The posted fields; empty for anything but a post. */
  readonly form: URLSearchParams;
  readonly guild: DirectoryGuildDetail;
  readonly locale: AppLocale;
  readonly strings: ConsoleStrings;
  readonly csrfToken: string;
}

export interface GateDeps {
  readonly sessions: AdminSessionRepository;
  readonly directory: GuildDirectory;
  readonly publicBaseUrl: string;
  readonly now: () => number;
}

/** Decides who gets to see and post what, the same way for every console page. */
export interface Gate {
  visitor(request: HttpRequest): Visitor;
  /**
   * A form post has to come from the console itself. Browsers send `Origin` on
   * every post; `Referer` covers the odd one that strips it.
   */
  fromThisSite(request: HttpRequest): boolean;
  csrfValid(form: URLSearchParams, session: AdminSession): boolean;
  crossSitePage(who: Visitor): HttpResponse;
  /**
   * A route about the server whose id the pattern captures first. The handler
   * runs only for a signed-in visitor, a genuine post and a server that exists.
   */
  guildRoute(
    methods: readonly string[],
    pattern: RegExp,
    handle: (request: GuildRequest) => HttpResponse | Promise<HttpResponse>,
  ): HttpRoute;
}

const deadEnd = (who: Visitor, status: number, message: string): HttpResponse =>
  html(
    status,
    messagePage({ locale: who.locale, strings: who.strings, title: String(status), message }),
  );

export const createGate = (deps: GateDeps): Gate => {
  const { origin } = new URL(deps.publicBaseUrl);

  const visitor: Gate['visitor'] = (request) => {
    const locale = resolveLocale(request.headers['accept-language']);
    const token = parseCookies(request.headers['cookie']).get(SESSION_COOKIE);
    return {
      locale,
      strings: consoleStringsFor(locale),
      session: token === undefined ? undefined : deps.sessions.find(sha256(token), deps.now()),
    };
  };

  const fromThisSite: Gate['fromThisSite'] = (request) => {
    const sentOrigin = request.headers['origin'];
    if (sentOrigin !== undefined) {
      return sentOrigin === origin;
    }
    return request.headers['referer']?.startsWith(`${origin}/`) === true;
  };

  const csrfValid: Gate['csrfValid'] = (form, session) =>
    sameText(form.get('csrf') ?? '', session.csrfToken);

  const crossSitePage: Gate['crossSitePage'] = (who) => deadEnd(who, 403, who.strings.crossSite);

  return {
    visitor,
    fromThisSite,
    csrfValid,
    crossSitePage,

    guildRoute: (methods, pattern, handle) => ({
      methods,
      pattern,
      handle: (match, request) => {
        const who = visitor(request);
        if (who.session === undefined) {
          return redirect(loginPath());
        }

        const form = new URLSearchParams(request.body);
        if (
          request.method === 'POST' &&
          (!fromThisSite(request) || !csrfValid(form, who.session))
        ) {
          return crossSitePage(who);
        }

        const guild = deps.directory.find(match[1] ?? '');
        if (guild === null) {
          return deadEnd(who, 404, who.strings.notFound);
        }

        return handle({
          match,
          request,
          form,
          guild,
          locale: who.locale,
          strings: who.strings,
          csrfToken: who.session.csrfToken,
        });
      },
    }),
  };
};
