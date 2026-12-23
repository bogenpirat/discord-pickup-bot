/** What a person's own slash commands do; each name is one of these plus the trigger. */
export const NICK_ACTIONS = ['add', 'del', 'list', 'get'] as const;

export type NickAction = (typeof NICK_ACTIONS)[number];

/** Discord caps command names at 32 characters, and `list` takes four of them. */
export const MAX_TRIGGER_LENGTH = 28;

const TRIGGER_PATTERN = new RegExp(`^[\\p{L}\\p{N}_]{1,${MAX_TRIGGER_LENGTH}}$`, 'u');

/** Lowercase because command names have to be, NFC so an umlaut has one spelling. */
export const parseTrigger = (raw: string): string | null => {
  const trigger = raw.trim().replace(/^!/, '').normalize('NFC').toLowerCase();
  return TRIGGER_PATTERN.test(trigger) ? trigger : null;
};

export const nickCommandName = (action: NickAction, trigger: string): string =>
  `${action}${trigger}`;

export interface ParsedNickCommand {
  readonly action: NickAction;
  readonly trigger: string;
}

/** Reads `addjulian` back into its parts, or null for any other command. */
export const parseNickCommandName = (name: string): ParsedNickCommand | null => {
  const action = NICK_ACTIONS.find((candidate) => name.startsWith(candidate));
  if (action === undefined) {
    return null;
  }
  const trigger = name.slice(action.length);
  return parseTrigger(trigger) === trigger ? { action, trigger } : null;
};
