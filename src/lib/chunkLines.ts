/** Joins lines into as few texts as fit the limit, never splitting a line. */
export const chunkLines = (lines: readonly string[], maxLength: number): string[] => {
  const chunks: string[] = [];
  let current: string | null = null;

  for (const line of lines) {
    const joined: string = current === null ? line : `${current}\n${line}`;
    if (current !== null && joined.length > maxLength) {
      chunks.push(current);
      current = line;
    } else {
      current = joined;
    }
  }

  return current === null ? chunks : [...chunks, current];
};
