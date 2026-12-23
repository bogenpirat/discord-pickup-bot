import { describe, expect, it } from 'vitest';
import { createRotation, type Rotation } from '../../../src/domain/nicknames/rotation.ts';

const ENTRIES = ['a', 'b', 'c', 'd', 'e'];

/** Always takes the first of what is left, so nothing moves. */
const first = () => 0;
/** Always takes the last, so the order is reversed and inserts go to the back. */
const last = () => 0.999;

const take = (rotation: Rotation, count: number) =>
  Array.from({ length: count }, () => rotation.next());

describe('createRotation', () => {
  it('shuffles the entries', () => {
    expect(take(createRotation(ENTRIES, last), 5)).toEqual(['e', 'd', 'c', 'b', 'a']);
  });

  it('goes through everything once per round, in the same order each time', () => {
    const rotation = createRotation(ENTRIES, Math.random);
    const round = take(rotation, 5);

    expect(round.toSorted()).toEqual(ENTRIES);
    expect(take(rotation, 10)).toEqual([...round, ...round]);
  });

  it('answers null when empty', () => {
    expect(createRotation([], Math.random).next()).toBeNull();
  });

  it('inserts at a random position without reordering the others', () => {
    const early = createRotation(ENTRIES, first);
    early.insert('new');
    expect(take(early, 6)).toEqual(['new', ...ENTRIES]);

    const draws = [0, 0, 0, 0, 0, 0.5];
    const middle = createRotation(ENTRIES, () => draws.shift() ?? 0);
    middle.insert('new');
    expect(take(middle, 6)).toEqual(['a', 'b', 'c', 'new', 'd', 'e']);

    const none = createRotation([], last);
    none.insert('only');
    expect(take(none, 2)).toEqual(['only', 'only']);
  });

  it('neither skips nor repeats when an entry is removed mid-round', () => {
    const rotation = createRotation(ENTRIES, first);
    take(rotation, 2);
    rotation.remove('a');
    rotation.remove('d');

    expect(take(rotation, 4)).toEqual(['c', 'e', 'b', 'c']);
  });
});
