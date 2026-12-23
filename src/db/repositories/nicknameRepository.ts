import type { DatabaseSync } from 'node:sqlite';
import { asNullableText, asNumber, asText, type SqlRow } from '../rows.ts';

/** Someone who has nicknames, known in one server by their trigger word. */
export interface NickPerson {
  readonly id: number;
  readonly guildId: string;
  readonly trigger: string;
  /** Their Discord account, or null when they were set up before accounts were linked. */
  readonly userId: string | null;
}

export interface NicknameRepository {
  /** Answers null when the server already has a person with this trigger. */
  createPerson(
    guildId: string,
    trigger: string,
    userId: string,
    createdBy: string,
    now: number,
  ): NickPerson | null;
  findPerson(guildId: string, trigger: string): NickPerson | undefined;
  listPeople(guildId: string): NickPerson[];
  listAllPeople(): NickPerson[];
  linkAccount(personId: number, userId: string): void;
  /** Takes the person's nicknames along. */
  removePerson(personId: number): void;
  /** Answers false when the person already has this nickname. */
  addNickname(personId: number, nickname: string, addedBy: string, now: number): boolean;
  removeNickname(personId: number, nickname: string): void;
  /** Oldest first. */
  listNicknames(personId: number): string[];
}

const toPerson = (row: SqlRow): NickPerson => ({
  id: asNumber(row['id']),
  guildId: asText(row['guild_id']),
  trigger: asText(row['trigger_word']),
  userId: asNullableText(row['user_id']),
});

export const createNicknameRepository = (db: DatabaseSync): NicknameRepository => {
  const insertPerson = db.prepare(
    `INSERT INTO nick_people (guild_id, trigger_word, user_id, created_by, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (guild_id, trigger_word) DO NOTHING`,
  );
  const selectPerson = db.prepare(
    'SELECT * FROM nick_people WHERE guild_id = ? AND trigger_word = ?',
  );
  const selectPeople = db.prepare(
    'SELECT * FROM nick_people WHERE guild_id = ? ORDER BY trigger_word ASC',
  );
  const selectAllPeople = db.prepare('SELECT * FROM nick_people ORDER BY id ASC');
  const updateAccount = db.prepare('UPDATE nick_people SET user_id = ? WHERE id = ?');
  const deletePerson = db.prepare('DELETE FROM nick_people WHERE id = ?');
  const insertNickname = db.prepare(
    `INSERT INTO nicknames (person_id, nickname, added_by, added_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT (person_id, nickname) DO NOTHING`,
  );
  const deleteNickname = db.prepare('DELETE FROM nicknames WHERE person_id = ? AND nickname = ?');
  const selectNicknames = db.prepare(
    'SELECT nickname FROM nicknames WHERE person_id = ? ORDER BY id ASC',
  );

  return {
    createPerson: (guildId, trigger, userId, createdBy, now) => {
      const result = insertPerson.run(guildId, trigger, userId, createdBy, now);
      return result.changes > 0
        ? { id: Number(result.lastInsertRowid), guildId, trigger, userId }
        : null;
    },
    findPerson: (guildId, trigger) => {
      const row = selectPerson.get(guildId, trigger);
      return row === undefined ? undefined : toPerson(row as SqlRow);
    },
    listPeople: (guildId) => (selectPeople.all(guildId) as SqlRow[]).map(toPerson),
    listAllPeople: () => (selectAllPeople.all() as SqlRow[]).map(toPerson),
    linkAccount: (personId, userId) => {
      updateAccount.run(userId, personId);
    },
    removePerson: (personId) => {
      deletePerson.run(personId);
    },
    addNickname: (personId, nickname, addedBy, now) =>
      insertNickname.run(personId, nickname, addedBy, now).changes > 0,
    removeNickname: (personId, nickname) => {
      deleteNickname.run(personId, nickname);
    },
    listNicknames: (personId) =>
      (selectNicknames.all(personId) as SqlRow[]).map((row) => asText(row['nickname'])),
  };
};
