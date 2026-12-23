import { describe, expect, it, vi } from 'vitest';
import { replaceTriggers } from '../../../src/domain/nicknames/replaceTriggers.ts';

const NICKS: Readonly<Record<string, string>> = {
  julian: 'Jules',
  julianna: 'Anna',
  bob: 'Bobby',
  jürgen: 'Jogi',
};

const replace = (content: string, triggers = Object.keys(NICKS)) =>
  replaceTriggers(content, triggers, (trigger) => NICKS[trigger] ?? null);

describe('replaceTriggers', () => {
  it.each([
    ["hey !julian, what's up", "hey Jules, what's up"],
    ['!JuLiAn', 'Jules'],
    ["!julian's (!bob)", "Jules's (Bobby)"],
    ['!julians', 'Juless'],
    ['foo!julianbar', 'fooJulesbar'],
    ['!julian!bob', 'JulesBobby'],
    ['!!julian', '!Jules'],
    ['!JÜRGEN', 'Jogi'],
    ['!ju\u0308rgen', 'Jogi'],
    ['one\n!bob\nthree', 'one\nBobby\nthree'],
  ])('turns %j into %j', (content, expected) => {
    expect(replace(content)).toBe(expected);
  });

  it('prefers the longest trigger, whatever order they come in', () => {
    expect(replace('!julianna !julian', ['julian', 'julianna'])).toBe('Anna Jules');
    expect(replace('!julianna !julian', ['julianna', 'julian'])).toBe('Anna Jules');
  });

  it('does not fall back to a shorter trigger when the longest has no nickname', () => {
    const pick = (trigger: string) => (trigger === 'julian' ? 'Jules' : null);
    expect(replaceTriggers('!julianna !julian', ['julian', 'julianna'], pick)).toBe(
      '!julianna Jules',
    );
  });

  it('leaves links and mentions intact', () => {
    expect(replace('https://x.test/!julian <@!123> !julian', ['julian', '123'])).toBe(
      'https://x.test/!julian <@!123> Jules',
    );
  });

  it('asks once per trigger and repeats the answer', () => {
    let turn = 0;
    const pick = vi.fn((trigger: string) => {
      turn += 1;
      return `${trigger}${turn}`;
    });

    expect(replaceTriggers('!bob !julian !BOB', ['bob', 'julian'], pick)).toBe('bob1 julian2 bob1');
    expect(pick).toHaveBeenCalledTimes(2);
  });

  it('inserts nicknames literally', () => {
    expect(replaceTriggers('hi !bob', ['bob'], () => '$& $1 !bob')).toBe('hi $& $1 !bob');
  });

  it.each(['no trigger', 'julian', '!nobody', 'https://x.test/!bob'])(
    'answers null for %j',
    (content) => {
      expect(replace(content)).toBeNull();
    },
  );

  it('answers null without triggers or nicknames', () => {
    expect(replace('wow!', [])).toBeNull();
    expect(replaceTriggers('!bob', ['bob'], () => null)).toBeNull();
  });
});
