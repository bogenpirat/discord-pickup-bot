import { type Client, DiscordAPIError, type GuildMember, RESTJSONErrorCodes } from 'discord.js';

export interface DiscordAccount {
  readonly id: string;
  /** Unique across Discord, unlike the name shown in a server. */
  readonly username: string;
  readonly displayName: string;
}

export type AccountMatch =
  | { readonly kind: 'found'; readonly account: DiscordAccount }
  | { readonly kind: 'none' }
  | { readonly kind: 'ambiguous'; readonly candidates: readonly DiscordAccount[] };

/**
 * Finds Discord accounts by what a person would type. Listing a server's
 * members takes a privileged intent, so they are searched for instead.
 */
export interface AccountLookup {
  /** Looks for one member by user ID, username or server nickname. */
  find(guildId: string, query: string): Promise<AccountMatch>;
  /** Who an account belongs to, or null when Discord cannot say. */
  describe(userId: string): Promise<DiscordAccount | null>;
}

const SEARCH_LIMIT = 25;
const USER_ID = /^(?:<@!?)?(\d{17,20})>?$/;

const toAccount = (member: GuildMember): DiscordAccount => ({
  id: member.id,
  username: member.user.username,
  displayName: member.displayName,
});

const isUnknown = (error: unknown): boolean =>
  error instanceof DiscordAPIError &&
  (error.code === RESTJSONErrorCodes.UnknownMember ||
    error.code === RESTJSONErrorCodes.UnknownUser);

/** An exact username settles it, then an exact name, then being the only match. */
const pickMatch = (accounts: readonly DiscordAccount[], name: string): AccountMatch => {
  const wanted = name.toLowerCase();
  const tiers = [
    accounts.filter(({ username }) => username.toLowerCase() === wanted),
    accounts.filter(({ displayName }) => displayName.toLowerCase() === wanted),
    accounts,
  ];
  const candidates = tiers.find((tier) => tier.length > 0) ?? [];
  const [account, ...others] = candidates;

  if (account === undefined) {
    return { kind: 'none' };
  }
  return others.length === 0 ? { kind: 'found', account } : { kind: 'ambiguous', candidates };
};

export const createAccountLookup = (client: Pick<Client, 'guilds' | 'users'>): AccountLookup => ({
  find: async (guildId, query) => {
    const guild = client.guilds.cache.get(guildId);
    const name = query.trim().replace(/^@/, '');
    if (guild === undefined || name === '') {
      return { kind: 'none' };
    }

    const userId = USER_ID.exec(name)?.[1];
    if (userId === undefined) {
      const members = await guild.members.search({ query: name, limit: SEARCH_LIMIT });
      return pickMatch([...members.values()].map(toAccount), name);
    }

    try {
      return { kind: 'found', account: toAccount(await guild.members.fetch(userId)) };
    } catch (error) {
      if (isUnknown(error)) {
        return { kind: 'none' };
      }
      throw error;
    }
  },

  describe: async (userId) => {
    const user = await client.users.fetch(userId).catch(() => null);
    return user === null
      ? null
      : { id: user.id, username: user.username, displayName: user.displayName };
  },
});
