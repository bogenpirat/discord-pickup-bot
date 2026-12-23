import { handleClose } from '../buttons/close.ts';
import { handleRespond } from '../buttons/respond.ts';
import { cinemaCommand } from '../commands/cinema.ts';
import { cinemaTimeCommand } from '../commands/cinemaTime.ts';
import { eloCommand, eloPrivateCommand } from '../commands/elo.ts';
import { lastCommand, lastPrivateCommand } from '../commands/last.ts';
import { nickCommandFor } from '../commands/nick.ts';
import { nickPersonCommand } from '../commands/nickPerson.ts';
import { pickupConfigCommand } from '../commands/pickupConfig.ts';
import { valoCommand } from '../commands/valo.ts';
import { valoAccountCommand } from '../commands/valoAccount.ts';
import { valoApiCommand } from '../commands/valoApi.ts';
import { valoTimeCommand } from '../commands/valoTime.ts';
import { wdCommand, wdPrivateCommand } from '../commands/wd.ts';
import { aliasCommand } from '../discord/aliasCommand.ts';
import { type ButtonRegistry, createButtonRegistry } from '../discord/buttonRegistry.ts';
import { type CommandRegistry, createCommandRegistry } from '../discord/commandRegistry.ts';
import type { SlashCommand } from '../discord/types.ts';

export const COMMANDS: readonly SlashCommand[] = [
  valoCommand,
  aliasCommand(valoCommand, 'pickup'),
  cinemaCommand,
  valoTimeCommand,
  aliasCommand(valoTimeCommand, 'pickup-time'),
  cinemaTimeCommand,
  pickupConfigCommand,
  valoAccountCommand,
  valoApiCommand,
  eloCommand,
  aliasCommand(eloCommand, 'mmr'),
  eloPrivateCommand,
  aliasCommand(eloPrivateCommand, 'mmr-private'),
  lastCommand,
  lastPrivateCommand,
  wdCommand,
  wdPrivateCommand,
  nickPersonCommand,
];

export const buildCommandRegistry = (): CommandRegistry =>
  createCommandRegistry(COMMANDS, nickCommandFor);

export const buildButtonRegistry = (): ButtonRegistry =>
  createButtonRegistry({ respond: handleRespond, close: handleClose });
