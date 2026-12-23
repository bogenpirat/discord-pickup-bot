import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Events } from 'discord.js';
import { createAppContext } from './app/context.ts';
import { buildButtonRegistry, buildCommandRegistry } from './app/registries.ts';
import { createAuditFileSink } from './audit/file.ts';
import { createAuditTrail, createDisabledAuditTrail } from './audit/trail.ts';
import { loadEnv } from './config/env.ts';
import { openDatabase } from './db/database.ts';
import { createAdminSessionRepository } from './db/repositories/adminSessionRepository.ts';
import { createAccountLookup } from './discord/accountLookup.ts';
import { createClient } from './discord/client.ts';
import { createGuildDirectory } from './discord/guildDirectory.ts';
import { syncNickCommands } from './discord/nickCommandRegistrar.ts';
import { createNicknameListener } from './discord/nicknameListener.ts';
import { createNickPeople } from './discord/nickPeople.ts';
import { createSteamLinkListener } from './discord/steamLinkListener.ts';
import { createLoginThrottle } from './http/admin/loginThrottle.ts';
import { adminConsoleRoutes } from './http/admin/routes.ts';
import { pickupCalendarRoute } from './http/routes/pickupCalendar.ts';
import { valorantPlaygroundRoute } from './http/routes/valorantPlayground.ts';
import { wardogsJoinRoute } from './http/routes/wardogsJoin.ts';
import { type RunningHttpServer, startHttpServer } from './http/server.ts';
import { createRateLimiter } from './lib/rateLimiter.ts';
import { createLogger } from './logger.ts';
import { createSteamClient } from './steam/client.ts';
import { startSteamWatchPoller } from './steam/poller.ts';
import { createTmdbClient } from './tmdb/client.ts';
import { createValorantClient, type ValorantClient } from './valorant/client.ts';
import { createWardogsClient } from './wardogs/client.ts';

const HEARTBEAT_INTERVAL_MS = 30_000;

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL, env.NODE_ENV !== 'production');

mkdirSync(dirname(env.DATABASE_PATH), { recursive: true });

const db = openDatabase(env.DATABASE_PATH);

// Built before the API client so the client can hand it every request it makes.
const audit =
  env.AUDIT_LOG_PATH === undefined
    ? createDisabledAuditTrail()
    : createAuditTrail({ write: createAuditFileSink(env.AUDIT_LOG_PATH, logger) });

logger.info(
  env.AUDIT_LOG_PATH === undefined
    ? { enabled: false }
    : { enabled: true, path: env.AUDIT_LOG_PATH },
  'audit log',
);

// Without a key the bot still runs its pickup duties; the Valorant commands are
// registered either way and refuse at call time, because command registration
// happens in a separate process that has no access to this context.
const valorant: ValorantClient | null =
  env.VALORANT_API_KEY === undefined
    ? null
    : createValorantClient({
        apiKey: env.VALORANT_API_KEY,
        limiter: createRateLimiter({ limit: env.VALORANT_RATE_LIMIT_PER_MINUTE }),
        onRequest: audit.addApiCall,
      });

logger.info(
  valorant === null
    ? { enabled: false }
    : { enabled: true, requestsPerMinute: env.VALORANT_RATE_LIMIT_PER_MINUTE },
  'valorant api client',
);

logger.info({ apiKey: env.WARDOGS_API_KEY !== undefined }, 'wardogs api client');

const movies = env.TMDB_API_KEY === undefined ? null : createTmdbClient(env.TMDB_API_KEY);
logger.info({ enabled: movies !== null }, 'tmdb client');

const context = createAppContext(
  db,
  logger,
  env.POWER_USER_IDS,
  env.PUBLIC_BASE_URL ?? null,
  valorant,
  audit,
  createWardogsClient(fetch, Date.now, env.WARDOGS_API_KEY ?? null),
  movies,
);
const commands = buildCommandRegistry();
const buttons = buildButtonRegistry();
const client = createClient();
const steamClient = createSteamClient();
const steamPoller = startSteamWatchPoller(context, client, steamClient);

const beat = (): void => {
  try {
    writeFileSync(env.HEARTBEAT_PATH, String(Date.now()));
  } catch (error) {
    logger.warn({ err: error }, 'could not write heartbeat');
  }
};

let httpServer: RunningHttpServer | null = null;

client.once(Events.ClientReady, (ready) => {
  logger.info({ user: ready.user.tag, guilds: ready.guilds.cache.size }, 'logged in');
  beat();
  void steamPoller.runNow();
  void syncNickCommands(ready, context);

  // One request, once, for names the API otherwise leaves as bare uuids. The
  // dump describes the game build, so it goes stale with a patch rather than
  // with a match, and re-reading it per command would spend the rate limit on
  // data that has not moved. Deliberately not awaited: nothing depends on it
  // being there, and a slow content call should not hold up the gateway.
  void context.content.load();

  // Started here rather than at boot: every value in a served calendar file comes
  // from SQLite except the guild name, which is read from a cache that stays empty
  // until the gateway handshake finishes. Binding a moment later costs a brief
  // connection refused and buys never serving a file with a half-built title.
  const baseUrl = env.PUBLIC_BASE_URL;

  if (baseUrl !== undefined) {
    // The playground needs both a client to drive and a secret to hide behind;
    // without either it is simply not part of the route table, so its path 404s
    // exactly like any other unclaimed one.
    const playgroundSecret = env.VALORANT_PLAYGROUND_SECRET;
    const playground =
      valorant === null || playgroundSecret === undefined
        ? []
        : [
            valorantPlaygroundRoute({
              client: valorant,
              content: context.content,
              secret: playgroundSecret,
              logger,
            }),
          ];

    if (playground.length > 0) {
      logger.info(
        { url: `${baseUrl}/pickup/${playgroundSecret}/valorant-playground` },
        'valorant api playground served',
      );
    }

    // The console claims the root of /pickup/, so it goes last: every other
    // route under the prefix is more specific and wins first.
    const passwordHash = env.ADMIN_PASSWORD_HASH;
    const adminConsole =
      passwordHash === undefined
        ? []
        : adminConsoleRoutes({
            db,
            settings: context.settings,
            steamWatches: context.steamWatches,
            nicknames: context.nicknames,
            people: createNickPeople(client, context),
            accounts: createAccountLookup(client),
            sessions: createAdminSessionRepository(db),
            directory: createGuildDirectory(client),
            credentials: { username: env.ADMIN_USERNAME, passwordHash },
            publicBaseUrl: baseUrl,
            throttle: createLoginThrottle({
              maxFailures: 5,
              windowMs: 15 * 60 * 1000,
              now: Date.now,
            }),
            logger,
            now: Date.now,
          });

    logger.info(
      adminConsole.length === 0 ? { enabled: false } : { enabled: true, url: `${baseUrl}/pickup/` },
      'web console',
    );

    httpServer = startHttpServer({
      port: env.HTTP_PORT,
      routes: [
        pickupCalendarRoute({
          pickups: context.pickups,
          guildName: (guildId) => client.guilds.cache.get(guildId)?.name ?? null,
          baseUrl,
          now: Date.now,
        }),
        wardogsJoinRoute({ wardogs: context.wardogs, logger, now: Date.now }),
        ...playground,
        ...adminConsole,
      ],
      logger,
    });
  }
});

const heartbeat = setInterval(beat, HEARTBEAT_INTERVAL_MS);
heartbeat.unref();

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isChatInputCommand()) {
    await commands.dispatch(interaction, context);
    return;
  }
  if (interaction.isAutocomplete()) {
    await commands.dispatchAutocomplete(interaction, context);
    return;
  }
  if (interaction.isButton()) {
    await buttons.dispatch(interaction, context);
  }
});

client.on(Events.MessageCreate, createSteamLinkListener(context, steamClient));
client.on(Events.MessageCreate, createNicknameListener(context));

client.on(Events.Error, (error) => {
  logger.error({ err: error }, 'discord client error');
});

const shutdown = (signal: string): void => {
  logger.info({ signal }, 'shutting down');
  clearInterval(heartbeat);
  steamPoller.stop();
  httpServer?.close();
  void client.destroy().finally(() => {
    db.close();
    process.exit(0);
  });
};

process.on('SIGINT', () => {
  shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});

await client.login(env.DISCORD_TOKEN);
