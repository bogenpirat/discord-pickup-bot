/** Links and user mentions, which a replacement inside would break. */
const UNTOUCHABLE = 'https?:\\/\\/[^\\s<>]+|<@!?\\d+>';

/**
 * Puts a nickname in place of every `!trigger`, wherever it stands, even inside
 * a word. The longest trigger wins where several fit. `pick` is asked once per
 * trigger, so a person keeps one nickname throughout the text; null leaves the
 * trigger as typed.
 *
 * Answers null when nothing was replaced.
 */
export const replaceTriggers = (
  content: string,
  triggers: readonly string[],
  pick: (trigger: string) => string | null,
): string | null => {
  if (triggers.length === 0) {
    return null;
  }

  // Triggers hold only letters, digits and underscores, so none needs escaping.
  const longestFirst = triggers.toSorted((a, b) => b.length - a.length).join('|');
  const pattern = new RegExp(`${UNTOUCHABLE}|!(${longestFirst})`, 'giu');
  const picked = new Map<string, string | null>();
  let replaced = false;

  const text = content.normalize('NFC').replace(pattern, (match: string, name?: string) => {
    if (name === undefined) {
      return match;
    }
    const trigger = name.toLowerCase();
    if (!picked.has(trigger)) {
      picked.set(trigger, pick(trigger));
    }
    const nickname = picked.get(trigger);
    if (typeof nickname !== 'string') {
      return match;
    }
    replaced = true;
    return nickname;
  });

  return replaced ? text : null;
};
