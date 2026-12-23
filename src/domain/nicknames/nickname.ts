/** Short enough to be offered whole as an autocomplete choice, which caps at 100. */
export const MAX_NICKNAME_LENGTH = 80;

/** Tidies up the spaces. Answers null for a nickname that is blank or too long. */
export const parseNickname = (raw: string): string | null => {
  const nickname = raw.trim().replace(/\s+/g, ' ');
  return nickname === '' || nickname.length > MAX_NICKNAME_LENGTH ? null : nickname;
};
