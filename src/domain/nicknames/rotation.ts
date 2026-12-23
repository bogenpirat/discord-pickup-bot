/** Answers a number from 0 up to but not including 1, like `Math.random`. */
export type RandomSource = () => number;

/**
 * Hands out a list's entries in a shuffled but fixed order, starting over once
 * all have had their turn, so nothing repeats within a round.
 */
export interface Rotation {
  next(): string | null;
  /** Adds an entry at a random position without disturbing the others' order. */
  insert(entry: string): void;
  remove(entry: string): void;
}

const shuffle = (entries: readonly string[], random: RandomSource): string[] => {
  const pool = [...entries];
  const shuffled: string[] = [];
  while (pool.length > 0) {
    shuffled.push(...pool.splice(Math.floor(random() * pool.length), 1));
  }
  return shuffled;
};

export const createRotation = (entries: readonly string[], random: RandomSource): Rotation => {
  // The front is up next and moves to the back once used, so there is no
  // position to correct when entries come and go.
  let queue = shuffle(entries, random);

  return {
    next: () => {
      const entry = queue.shift();
      if (entry === undefined) {
        return null;
      }
      queue.push(entry);
      return entry;
    },

    insert: (entry) => {
      queue.splice(Math.floor(random() * (queue.length + 1)), 0, entry);
    },

    remove: (entry) => {
      queue = queue.filter((candidate) => candidate !== entry);
    },
  };
};
