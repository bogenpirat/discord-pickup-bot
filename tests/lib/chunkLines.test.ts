import { describe, expect, it } from 'vitest';
import { chunkLines } from '../../src/lib/chunkLines.ts';

describe('chunkLines', () => {
  it('fills each chunk up to the limit without splitting a line', () => {
    expect(chunkLines(['aa', 'bb', 'cc'], 5)).toEqual(['aa\nbb', 'cc']);
  });

  it('keeps everything together when it fits', () => {
    expect(chunkLines(['aa', 'bb'], 100)).toEqual(['aa\nbb']);
  });

  it('answers nothing for no lines', () => {
    expect(chunkLines([], 5)).toEqual([]);
  });
});
