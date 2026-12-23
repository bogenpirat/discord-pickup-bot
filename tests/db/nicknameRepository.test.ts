import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate } from '../../src/db/migrations.ts';
import {
  createNicknameRepository,
  type NicknameRepository,
  type NickPerson,
} from '../../src/db/repositories/nicknameRepository.ts';

describe('nicknameRepository', () => {
  let db: DatabaseSync;
  let repository: NicknameRepository;

  beforeEach(() => {
    db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    migrate(db);
    repository = createNicknameRepository(db);
  });

  const create = (guildId: string, trigger: string): NickPerson => {
    const person = repository.createPerson(guildId, trigger, 'account-1', 'u1', 1);
    if (person === null) {
      throw new Error(`${trigger} already exists`);
    }
    return person;
  };

  it('stores a person per server and refuses the same trigger twice', () => {
    const person = create('g1', 'julian');

    expect(repository.findPerson('g1', 'julian')).toEqual(person);
    expect(repository.findPerson('g2', 'julian')).toBeUndefined();
    expect(repository.createPerson('g1', 'julian', 'account-1', 'u2', 2)).toBeNull();
    expect(create('g2', 'julian').id).not.toBe(person.id);
  });

  it('changes the linked account, and reads people who have none', () => {
    const { id } = create('g1', 'julian');

    repository.linkAccount(id, 'account-2');
    expect(repository.findPerson('g1', 'julian')?.userId).toBe('account-2');

    db.exec('UPDATE nick_people SET user_id = NULL');
    expect(repository.findPerson('g1', 'julian')?.userId).toBeNull();
  });

  it('lists people by server and altogether', () => {
    create('g1', 'julian');
    create('g1', 'bob');
    create('g2', 'eve');

    expect(repository.listPeople('g1').map(({ trigger }) => trigger)).toEqual(['bob', 'julian']);
    expect(repository.listAllPeople()).toHaveLength(3);
  });

  it('adds, lists and removes nicknames', () => {
    const { id } = create('g1', 'julian');

    expect(repository.addNickname(id, 'Jules', 'u1', 1)).toBe(true);
    expect(repository.addNickname(id, 'Ace', 'u1', 2)).toBe(true);
    expect(repository.addNickname(id, 'JULES', 'u1', 3)).toBe(false);
    expect(repository.listNicknames(id)).toEqual(['Jules', 'Ace']);

    repository.removeNickname(id, 'Jules');
    expect(repository.listNicknames(id)).toEqual(['Ace']);
  });

  it('deletes the nicknames along with the person', () => {
    const { id } = create('g1', 'julian');
    repository.addNickname(id, 'Jules', 'u1', 1);

    repository.removePerson(id);

    expect(repository.findPerson('g1', 'julian')).toBeUndefined();
    expect(db.prepare('SELECT * FROM nicknames').all()).toEqual([]);
  });
});
