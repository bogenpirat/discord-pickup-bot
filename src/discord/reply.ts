import { type EmbedBuilder, MessageFlags, type RepliableInteraction } from 'discord.js';
import { chunkLines } from '../lib/chunkLines.ts';

export const replyEphemeral = async (
  interaction: RepliableInteraction,
  content: string,
  embeds: readonly EmbedBuilder[] = [],
): Promise<void> => {
  const payload = {
    content,
    ...(embeds.length === 0 ? {} : { embeds }),
    flags: MessageFlags.Ephemeral as const,
  };

  if (interaction.deferred || interaction.replied) {
    await interaction.followUp(payload);
    return;
  }
  await interaction.reply(payload);
};

/** Discord's cap on the text of one message. */
export const MAX_MESSAGE_LENGTH = 2000;

/** Answers with a list of any length, spread over as many replies as it takes. */
export const replyEphemeralLines = async (
  interaction: RepliableInteraction,
  lines: readonly string[],
): Promise<void> => {
  for (const chunk of chunkLines(lines, MAX_MESSAGE_LENGTH)) {
    await replyEphemeral(interaction, chunk);
  }
};
