import { describe, expect, it } from 'vitest';
import {
  MAX_TRIGGER_LENGTH,
  nickCommandName,
  parseNickCommandName,
  parseTrigger,
} from '../../../src/domain/nicknames/trigger.ts';

describe('parseTrigger', () => {
  it.each([
    ['julian', 'julian'],
    ['  !Julian ', 'julian'],
    ['JÜRGEN_2', 'jürgen_2'],
    ['ju\u0308rgen', 'jürgen'],
    ['a'.repeat(MAX_TRIGGER_LENGTH), 'a'.repeat(MAX_TRIGGER_LENGTH)],
  ])('reads %j as %j', (raw, expected) => {
    expect(parseTrigger(raw)).toBe(expected);
  });

  it.each(['', '!', 'two words', 'dash-ed', 'a|b', '.*', 'a'.repeat(MAX_TRIGGER_LENGTH + 1)])(
    'refuses %j',
    (raw) => {
      expect(parseTrigger(raw)).toBeNull();
    },
  );
});

describe('parseNickCommandName', () => {
  it.each(['add', 'del', 'list', 'get'] as const)('reads back a /%s command', (action) => {
    expect(parseNickCommandName(nickCommandName(action, 'julian'))).toEqual({
      action,
      trigger: 'julian',
    });
  });

  it.each(['valo', 'nick-person', 'add', 'add-julian', 'addJulian'])('ignores /%s', (name) => {
    expect(parseNickCommandName(name)).toBeNull();
  });
});
