import type { DatabaseSync } from 'node:sqlite';

export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE guild_settings (
    guild_id          TEXT PRIMARY KEY,
    pickup_channel_id TEXT,
    mention_role_id   TEXT,
    timezone          TEXT NOT NULL DEFAULT 'Europe/Berlin',
    updated_at        INTEGER NOT NULL
  );

  CREATE TABLE pickups (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id       TEXT NOT NULL,
    channel_id     TEXT NOT NULL,
    message_id     TEXT UNIQUE,
    creator_id     TEXT NOT NULL,
    starts_at      INTEGER,
    starts_at_text TEXT,
    note           TEXT,
    status         TEXT NOT NULL DEFAULT 'open',
    created_at     INTEGER NOT NULL,
    closed_at      INTEGER
  );

  CREATE INDEX idx_pickups_guild_status ON pickups (guild_id, status);

  CREATE TABLE pickup_responses (
    pickup_id    INTEGER NOT NULL REFERENCES pickups (id) ON DELETE CASCADE,
    user_id      TEXT NOT NULL,
    choice       TEXT NOT NULL,
    responded_at INTEGER NOT NULL,
    PRIMARY KEY (pickup_id, user_id)
  );
  `,
  `
  ALTER TABLE guild_settings ADD COLUMN config_role_id TEXT;
  `,
  `
  ALTER TABLE guild_settings ADD COLUMN emoji_in TEXT;
  ALTER TABLE guild_settings ADD COLUMN emoji_later TEXT;
  ALTER TABLE guild_settings ADD COLUMN emoji_out TEXT;
  `,
  `
  ALTER TABLE guild_settings ADD COLUMN steam_watch_channel_id TEXT;

  CREATE TABLE steam_watches (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id          TEXT NOT NULL,
    channel_id        TEXT NOT NULL,
    message_id        TEXT NOT NULL,
    app_id            INTEGER NOT NULL,
    game_name         TEXT NOT NULL,
    status            TEXT NOT NULL DEFAULT 'pending',
    release_date      INTEGER,
    release_date_text TEXT,
    next_check_at     INTEGER NOT NULL,
    created_at        INTEGER NOT NULL,
    updated_at        INTEGER NOT NULL
  );

  CREATE UNIQUE INDEX idx_steam_watches_guild_app ON steam_watches (guild_id, app_id);
  CREATE INDEX idx_steam_watches_next_check ON steam_watches (next_check_at);
  `,
  `
  -- Keyed by the Discord user rather than by (guild, user): a person's Riot
  -- account is the same in every server, and the puuid is what survives a Riot
  -- ID change, so it is the column everything downstream will join on.
  CREATE TABLE riot_accounts (
    discord_user_id TEXT PRIMARY KEY,
    puuid           TEXT NOT NULL UNIQUE,
    riot_name       TEXT NOT NULL,
    riot_tag        TEXT NOT NULL,
    region          TEXT NOT NULL,
    linked_at       INTEGER NOT NULL,
    refreshed_at    INTEGER NOT NULL
  );
  `,
  `
  -- Every pickup posted before movie nights existed was a game call.
  ALTER TABLE pickups ADD COLUMN theme TEXT NOT NULL DEFAULT 'game';
  ALTER TABLE guild_settings ADD COLUMN cinema_channel_id TEXT;
  ALTER TABLE guild_settings ADD COLUMN cinema_role_id TEXT;
  `,
  `
  -- Logins to the web console. Only a hash of the cookie's token is stored, so
  -- a copy of the database does not hand out live sessions.
  CREATE TABLE admin_sessions (
    token_hash TEXT PRIMARY KEY,
    csrf_token TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE INDEX idx_admin_sessions_expires ON admin_sessions (expires_at);
  `,
  `
  -- The film a movie night shows, looked up on TMDB once when it is called, so
  -- re-rendering the poster on every click does not ask TMDB again. A title is
  -- what marks a pickup as having one; the rest may be missing on TMDB.
  ALTER TABLE pickups ADD COLUMN movie_title TEXT;
  ALTER TABLE pickups ADD COLUMN movie_year INTEGER;
  ALTER TABLE pickups ADD COLUMN movie_overview TEXT;
  ALTER TABLE pickups ADD COLUMN movie_poster_url TEXT;
  ALTER TABLE pickups ADD COLUMN movie_url TEXT;
  `,
  `
  -- TMDB's audience score for the film, kept with the rest of what was looked up.
  ALTER TABLE pickups ADD COLUMN movie_rating REAL;
  ALTER TABLE pickups ADD COLUMN movie_votes INTEGER;
  `,
  `
  -- The film's genres as TMDB listed them, a JSON array of names.
  ALTER TABLE pickups ADD COLUMN movie_genres TEXT;
  `,
  `
  -- How long the film runs in minutes, so its calendar event can end with it.
  ALTER TABLE pickups ADD COLUMN movie_runtime INTEGER;
  `,
  `
  -- People with nicknames, each known in a server by a trigger word.
  CREATE TABLE nick_people (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id     TEXT NOT NULL,
    trigger_word TEXT NOT NULL,
    created_by   TEXT NOT NULL,
    created_at   INTEGER NOT NULL,
    UNIQUE (guild_id, trigger_word)
  );

  CREATE TABLE nicknames (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    person_id INTEGER NOT NULL REFERENCES nick_people (id) ON DELETE CASCADE,
    nickname  TEXT NOT NULL COLLATE NOCASE,
    added_by  TEXT NOT NULL,
    added_at  INTEGER NOT NULL,
    UNIQUE (person_id, nickname)
  );
  `,
  `
  -- The Discord account to ping when someone's trigger is used. People set up
  -- before this existed have none until an admin picks one.
  ALTER TABLE nick_people ADD COLUMN user_id TEXT;
  `,
];

const readUserVersion = (db: DatabaseSync): number =>
  Number(db.prepare('PRAGMA user_version').all()[0]?.['user_version']);

export const migrate = (db: DatabaseSync): void => {
  const applied = readUserVersion(db);

  for (const [index, statement] of MIGRATIONS.entries()) {
    if (index < applied) {
      continue;
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(statement);
      db.exec(`PRAGMA user_version = ${index + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
};
