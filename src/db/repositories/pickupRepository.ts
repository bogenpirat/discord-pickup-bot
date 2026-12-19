import type { DatabaseSync } from 'node:sqlite';
import type { MovieDetails, MovieRating } from '../../domain/movies/parseTmdb.ts';
import { isPickupTheme, type PickupTheme } from '../../domain/pickupTheme.ts';
import { asNullableNumber, asNullableText, asNumber, asText, type SqlRow } from '../rows.ts';

export type PickupStatus = 'open' | 'closed';

/** The film a movie night shows, as TMDB described it when the night was called. */
export interface PickupMovie extends MovieDetails {
  /** The title's page on TMDB or IMDb, whichever the caller linked. */
  readonly url: string;
}

export interface PickupRecord {
  readonly id: number;
  readonly guildId: string;
  readonly channelId: string;
  readonly theme: PickupTheme;
  readonly messageId: string | null;
  readonly creatorId: string;
  readonly startsAt: number | null;
  readonly startsAtText: string | null;
  readonly note: string | null;
  readonly movie: PickupMovie | null;
  readonly status: PickupStatus;
  readonly createdAt: number;
  readonly closedAt: number | null;
}

export interface CreatePickupInput {
  readonly guildId: string;
  readonly channelId: string;
  readonly theme: PickupTheme;
  readonly creatorId: string;
  readonly startsAt: number | null;
  readonly startsAtText: string | null;
  readonly note: string | null;
  /** Only a movie night with a linked film has one. */
  readonly movie?: PickupMovie | null;
}

export interface PickupRepository {
  create(input: CreatePickupInput): number;
  attachMessage(id: number, messageId: string): void;
  findById(id: number): PickupRecord | undefined;
  findByMessageId(messageId: string): PickupRecord | undefined;
  /**
   * The most recent pickup of one theme that actually made it into the given
   * channel. Scoped per channel because pickups no longer all live in one
   * place, and per theme so `/valo-time` never moves a movie night's showtime.
   */
  findLatestPosted(
    guildId: string,
    channelId: string,
    theme: PickupTheme,
  ): PickupRecord | undefined;
  setStart(id: number, startsAt: number | null, startsAtText: string | null): void;
  close(id: number, closedAt: number): void;
  remove(id: number): void;
}

const toTheme = (value: unknown): PickupTheme => {
  const text = asText(value);
  return isPickupTheme(text) ? text : 'game';
};

const toRating = (row: SqlRow): MovieRating | null => {
  const score = asNullableNumber(row['movie_rating']);
  const votes = asNullableNumber(row['movie_votes']);
  return score === null || votes === null ? null : { score, votes };
};

/** A row from before genres were kept, or one that will not parse, simply has none. */
const toGenres = (value: unknown): string[] => {
  const text = asNullableText(value);
  if (text === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(text);
    return Array.isArray(parsed)
      ? parsed.filter((genre): genre is string => typeof genre === 'string')
      : [];
  } catch {
    return [];
  }
};

const toMovie = (row: SqlRow): PickupMovie | null => {
  const title = asNullableText(row['movie_title']);
  const url = asNullableText(row['movie_url']);
  return title === null || url === null
    ? null
    : {
        title,
        year: asNullableNumber(row['movie_year']),
        overview: asNullableText(row['movie_overview']),
        posterUrl: asNullableText(row['movie_poster_url']),
        rating: toRating(row),
        genres: toGenres(row['movie_genres']),
        runtimeMinutes: asNullableNumber(row['movie_runtime']),
        url,
      };
};

const toPickup = (row: SqlRow): PickupRecord => ({
  id: asNumber(row['id']),
  guildId: asText(row['guild_id']),
  channelId: asText(row['channel_id']),
  theme: toTheme(row['theme']),
  messageId: asNullableText(row['message_id']),
  creatorId: asText(row['creator_id']),
  startsAt: asNullableNumber(row['starts_at']),
  startsAtText: asNullableText(row['starts_at_text']),
  note: asNullableText(row['note']),
  movie: toMovie(row),
  status: asText(row['status']) === 'closed' ? 'closed' : 'open',
  createdAt: asNumber(row['created_at']),
  closedAt: asNullableNumber(row['closed_at']),
});

export const createPickupRepository = (db: DatabaseSync): PickupRepository => {
  const insertStatement = db.prepare(
    `INSERT INTO pickups (guild_id, channel_id, theme, creator_id, starts_at, starts_at_text, note,
                          movie_title, movie_year, movie_overview, movie_poster_url, movie_url,
                          movie_rating, movie_votes, movie_genres, movie_runtime, status,
                          created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
  );
  const attachStatement = db.prepare('UPDATE pickups SET message_id = ? WHERE id = ?');
  const byIdStatement = db.prepare('SELECT * FROM pickups WHERE id = ?');
  const byMessageStatement = db.prepare('SELECT * FROM pickups WHERE message_id = ?');
  const latestPostedStatement = db.prepare(
    `SELECT * FROM pickups
     WHERE guild_id = ? AND channel_id = ? AND theme = ? AND message_id IS NOT NULL
     ORDER BY created_at DESC, id DESC LIMIT 1`,
  );
  const setStartStatement = db.prepare(
    'UPDATE pickups SET starts_at = ?, starts_at_text = ? WHERE id = ?',
  );
  const closeStatement = db.prepare(
    "UPDATE pickups SET status = 'closed', closed_at = ? WHERE id = ? AND status = 'open'",
  );
  const deleteStatement = db.prepare('DELETE FROM pickups WHERE id = ?');

  return {
    create: (input) => {
      const movie = input.movie ?? null;
      const result = insertStatement.run(
        input.guildId,
        input.channelId,
        input.theme,
        input.creatorId,
        input.startsAt,
        input.startsAtText,
        input.note,
        movie?.title ?? null,
        movie?.year ?? null,
        movie?.overview ?? null,
        movie?.posterUrl ?? null,
        movie?.url ?? null,
        movie?.rating?.score ?? null,
        movie?.rating?.votes ?? null,
        movie === null ? null : JSON.stringify(movie.genres),
        movie?.runtimeMinutes ?? null,
        Date.now(),
      );
      return Number(result.lastInsertRowid);
    },
    attachMessage: (id, messageId) => {
      attachStatement.run(messageId, id);
    },
    findById: (id) => {
      const row = byIdStatement.get(id);
      return row === undefined ? undefined : toPickup(row as SqlRow);
    },
    findByMessageId: (messageId) => {
      const row = byMessageStatement.get(messageId);
      return row === undefined ? undefined : toPickup(row as SqlRow);
    },
    findLatestPosted: (guildId, channelId, theme) => {
      const row = latestPostedStatement.get(guildId, channelId, theme);
      return row === undefined ? undefined : toPickup(row as SqlRow);
    },
    setStart: (id, startsAt, startsAtText) => {
      setStartStatement.run(startsAt, startsAtText, id);
    },
    close: (id, closedAt) => {
      closeStatement.run(closedAt, id);
    },
    remove: (id) => {
      deleteStatement.run(id);
    },
  };
};
