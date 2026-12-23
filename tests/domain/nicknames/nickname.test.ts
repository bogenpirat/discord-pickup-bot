import { describe, expect, it } from 'vitest';
import { MAX_NICKNAME_LENGTH, parseNickname } from '../../../src/domain/nicknames/nickname.ts';

describe('parseNickname', () => {
  it('tidies up spaces', () => {
    expect(parseNickname('  The \n  Man ')).toBe('The Man');
  });

  it('accepts up to the maximum length', () => {
    expect(parseNickname('x'.repeat(MAX_NICKNAME_LENGTH))).toHaveLength(MAX_NICKNAME_LENGTH);
    expect(parseNickname('x'.repeat(MAX_NICKNAME_LENGTH + 1))).toBeNull();
  });

  it('refuses a blank one', () => {
    expect(parseNickname('   ')).toBeNull();
  });
});
