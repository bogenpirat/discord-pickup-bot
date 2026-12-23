import type { NicknameRepository, NickPerson } from '../db/repositories/nicknameRepository.ts';
import { createRotation, type RandomSource, type Rotation } from '../domain/nicknames/rotation.ts';

/**
 * Everyone's nicknames, and whose turn each nickname is. The nicknames are
 * stored; the order they come up in lives in memory and is drawn anew on every
 * start. Changes go through here so the two cannot drift apart.
 */
export interface NicknameBook {
  /** Answers null when the server already has a person with this trigger. */
  addPerson(
    guildId: string,
    trigger: string,
    userId: string,
    createdBy: string,
    now: number,
  ): NickPerson | null;
  findPerson(guildId: string, trigger: string): NickPerson | undefined;
  listPeople(guildId: string): NickPerson[];
  /** Sets whose Discord account this is, replacing any earlier one. */
  linkAccount(person: NickPerson, userId: string): void;
  removePerson(person: NickPerson): void;
  /** Answers false when the person already has this nickname, in any casing. */
  addNickname(person: NickPerson, nickname: string, addedBy: string, now: number): boolean;
  /** Answers the nickname as it was stored, or null when there was none. */
  removeNickname(person: NickPerson, nickname: string): string | null;
  listNicknames(person: NickPerson): string[];
  /** The nickname whose turn it is, or null when the person has none. */
  nextNickname(person: NickPerson): string | null;
}

export const createNicknameBook = (
  repository: NicknameRepository,
  random: RandomSource = Math.random,
): NicknameBook => {
  const rotations = new Map<number, Rotation>(
    repository
      .listAllPeople()
      .map(({ id }) => [id, createRotation(repository.listNicknames(id), random)]),
  );

  // Compared here rather than in SQL, where ignoring case stops at ASCII.
  const findStored = (person: NickPerson, nickname: string): string | undefined =>
    repository
      .listNicknames(person.id)
      .find((stored) => stored.toLowerCase() === nickname.toLowerCase());

  return {
    addPerson: (guildId, trigger, userId, createdBy, now) => {
      const person = repository.createPerson(guildId, trigger, userId, createdBy, now);
      if (person !== null) {
        rotations.set(person.id, createRotation([], random));
      }
      return person;
    },
    findPerson: repository.findPerson,
    listPeople: repository.listPeople,
    linkAccount: (person, userId) => {
      repository.linkAccount(person.id, userId);
    },
    removePerson: (person) => {
      repository.removePerson(person.id);
      rotations.delete(person.id);
    },
    addNickname: (person, nickname, addedBy, now) => {
      if (
        findStored(person, nickname) !== undefined ||
        !repository.addNickname(person.id, nickname, addedBy, now)
      ) {
        return false;
      }
      rotations.get(person.id)?.insert(nickname);
      return true;
    },
    removeNickname: (person, nickname) => {
      const stored = findStored(person, nickname);
      if (stored === undefined) {
        return null;
      }
      repository.removeNickname(person.id, stored);
      rotations.get(person.id)?.remove(stored);
      return stored;
    },
    listNicknames: (person) => repository.listNicknames(person.id),
    nextNickname: (person) => rotations.get(person.id)?.next() ?? null,
  };
};
