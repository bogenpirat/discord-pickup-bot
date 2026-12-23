import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { createNicknameBook, type NicknameBook } from '../../src/app/nicknameBook.ts';
import { migrate } from '../../src/db/migrations.ts';
import {
  createNicknameRepository,
  type NicknameRepository,
  type NickPerson,
} from '../../src/db/repositories/nicknameRepository.ts';

describe('nicknameBook', () => {
  let repository: NicknameRepository;
  let book: NicknameBook;
  let julian: NickPerson;

  beforeEach(() => {
    const db = new DatabaseSync(':memory:');
    db.exec('PRAGMA foreign_keys = ON');
    migrate(db);
    repository = createNicknameRepository(db);
    book = createNicknameBook(repository);
    julian = book.addPerson('g1', 'julian', 'account-1', 'u1', 0) as NickPerson;
  });

  const take = (source: NicknameBook, count: number) =>
    Array.from({ length: count }, () => source.nextNickname(julian));

  it('hands out every nickname once per round', () => {
    for (const nickname of ['a', 'b', 'c']) {
      book.addNickname(julian, nickname, 'u1', 0);
    }

    const round = take(book, 3);
    expect(round.toSorted()).toEqual(['a', 'b', 'c']);
    expect(take(book, 3)).toEqual(round);
  });

  it('shuffles the stored nicknames when it is created', () => {
    for (const nickname of ['a', 'b', 'c']) {
      book.addNickname(julian, nickname, 'u1', 0);
    }

    expect(
      take(
        createNicknameBook(repository, () => 0),
        3,
      ),
    ).toEqual(['a', 'b', 'c']);
    expect(
      take(
        createNicknameBook(repository, () => 0.999),
        3,
      ),
    ).toEqual(['c', 'b', 'a']);
  });

  it('refuses a nickname that differs only in case, umlauts included', () => {
    expect(book.addNickname(julian, 'Ärger', 'u1', 0)).toBe(true);
    expect(book.addNickname(julian, 'äRGER', 'u1', 0)).toBe(false);
    expect(take(book, 2)).toEqual(['Ärger', 'Ärger']);
  });

  it('removes a nickname in any casing and stops handing it out', () => {
    book.addNickname(julian, 'Jules', 'u1', 0);

    expect(book.removeNickname(julian, 'nope')).toBeNull();
    expect(book.removeNickname(julian, 'jules')).toBe('Jules');
    expect(book.listNicknames(julian)).toEqual([]);
    expect(book.nextNickname(julian)).toBeNull();
  });

  it('links another account without touching whose turn it is', () => {
    book.addNickname(julian, 'a', 'u1', 0);
    book.addNickname(julian, 'b', 'u1', 0);
    const [first] = take(book, 1);

    book.linkAccount(julian, 'account-2');

    expect(book.findPerson('g1', 'julian')?.userId).toBe('account-2');
    expect(take(book, 1)).not.toEqual([first]);
  });

  it('forgets a removed person', () => {
    book.addNickname(julian, 'Jules', 'u1', 0);
    book.removePerson(julian);

    expect(book.listPeople('g1')).toEqual([]);
    expect(book.nextNickname(julian)).toBeNull();
  });

  it('refuses a person who already exists', () => {
    expect(book.addPerson('g1', 'julian', 'account-1', 'u1', 0)).toBeNull();
  });
});
