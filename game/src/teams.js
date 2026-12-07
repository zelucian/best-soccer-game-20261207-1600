// The two clubs: their names, kits and squads. Everything here is invented —
// no real club, player or badge is used anywhere in the game.
import { PALETTE } from './config.js';

export const HOME_TEAM = {
  key: 'home',
  name: 'Lantern Bay',
  short: 'LAN',
  direction: 1,
  shirt: PALETTE.homeShirt,
  shorts: PALETTE.homeShorts,
  trim: PALETTE.homeTrim,
  squad: [
    { name: 'Kip Marlow', number: 1, role: 'keeper' },
    { name: 'Dan Okafor', number: 4, role: 'defender' },
    { name: 'Rue Calloway', number: 3, role: 'defender' },
    { name: 'Sol Vance', number: 8, role: 'midfield' },
    { name: 'Bram Hale', number: 9, role: 'forward' },
  ],
};

export const AWAY_TEAM = {
  key: 'away',
  name: 'Saltmarsh Rovers',
  short: 'SAL',
  direction: -1,
  shirt: PALETTE.awayShirt,
  shorts: PALETTE.awayShorts,
  trim: PALETTE.awayTrim,
  squad: [
    { name: 'Tomas Rigg', number: 1, role: 'keeper' },
    { name: 'Ned Ferry', number: 2, role: 'defender' },
    { name: 'Ash Colt', number: 5, role: 'defender' },
    { name: 'Milo Grant', number: 7, role: 'midfield' },
    { name: 'Joss Pine', number: 10, role: 'forward' },
  ],
};

export const TEAMS = [HOME_TEAM, AWAY_TEAM];

/** The team attacking the opposite goal. */
export function otherTeam(team) {
  return team === HOME_TEAM ? AWAY_TEAM : HOME_TEAM;
}
