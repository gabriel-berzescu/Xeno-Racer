/**
 * Who sits where (owner: ui). What each of the two seats may drive with, and how a seat steps through the list. Pure: the game
 * holds the picks, the input system reads the devices.
 */
import type { KeyboardHalf, Seat } from '../core/contracts';

/**
 * A device a seat plays on. A pad is identified by its `Gamepad.index` (two controllers of the same model have the same id, so the
 * id says nothing about which is which). The keyboard is two devices, its halves (./bindings.ts KEY_HALVES); a seat that is alone
 * on the keyboard drives with both, whichever it holds.
 */
export type PlayerSource = { kind: 'pad'; index: number } | { kind: 'keyboard'; half: KeyboardHalf };

/** What a seat was given in the players step: a device, or nothing (the seat is off). */
export type SeatPick = PlayerSource | null;

// Sources are shared immutable objects (a seat's source is compared and handed out by reference all the time).
export const KEYBOARD_LEFT: PlayerSource = Object.freeze({ kind: 'keyboard', half: 'left' }) as PlayerSource;
export const KEYBOARD_RIGHT: PlayerSource = Object.freeze({ kind: 'keyboard', half: 'right' }) as PlayerSource;
const padSources: PlayerSource[] = [];
export function padSource(index: number): PlayerSource {
  return (padSources[index] ??= Object.freeze({ kind: 'pad', index }) as PlayerSource);
}
export function normSource(s: PlayerSource): PlayerSource {
  return s.kind === 'keyboard' ? (s.half === 'right' ? KEYBOARD_RIGHT : KEYBOARD_LEFT) : padSource(s.index);
}

/** True when two sources are the same device (the two halves of the keyboard are two devices). */
export function sameSource(a: PlayerSource | null, b: PlayerSource | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind === 'keyboard') return b.kind === 'keyboard' && (a.half === 'right') === (b.half === 'right');
  return b.kind === 'pad' && a.index === b.index;
}

const otherHalf = (s: PlayerSource): PlayerSource => (s.kind === 'keyboard' && s.half === 'left' ? KEYBOARD_RIGHT : KEYBOARD_LEFT);

/**
 * The devices a seat can take, in the order the players step goes through them: the two halves of the keyboard, each controller
 * that is connected (`pads`: their indices, ascending), and off.
 */
export function seatOptions(pads: readonly number[]): SeatPick[] {
  return [KEYBOARD_LEFT, KEYBOARD_RIGHT, ...pads.map(padSource), null];
}

/**
 * A seat takes the next (`step` 1) or the previous (-1) device of the list, round and round. A device the other seat holds is
 * taken from it and the other seat gets what this one had: the two swap, and never hold the same one. A seat that has nothing to
 * give for it (it is off, or its controller was unplugged) passes over what the other holds, so that stepping on from "off"
 * never turns the other player off. Both may be off. A seat whose controller was unplugged (it is not in the list any more)
 * steps on from the end of the list it leaves by.
 */
export function stepSeatPick(picks: readonly [SeatPick, SeatPick], pads: readonly number[], seat: Seat, step: -1 | 1): [SeatPick, SeatPick] {
  const opts = seatOptions(pads);
  const other: Seat = seat === 0 ? 1 : 0;
  const cur = picks[seat];
  let i = opts.findIndex((o) => sameSource(o, cur));
  const give: SeatPick = i >= 0 ? cur : null;
  if (i < 0) i = step > 0 ? -1 : opts.length;
  let next: SeatPick = null;
  for (let n = 0; n < opts.length; n++) {
    i = (i + step + opts.length) % opts.length;
    next = opts[i];
    if (next === null || give !== null || !sameSource(next, picks[other])) break;
  }
  const out: [SeatPick, SeatPick] = [picks[0], picks[1]];
  out[seat] = next;
  if (next !== null && sameSource(next, picks[other])) out[other] = give;
  return out;
}

/**
 * The players step opens: a seat that has nothing, and was not left with nothing by hand (`touched`), gets a device to start
 * with. Player 1: `primary`, what the menus were driven with last. Player 2: a controller nobody holds, else the keyboard (the
 * other half if player 1 is on it). So two players with no controller start on the two halves of the keyboard, and one with a
 * controller beside one on the keyboard start so too.
 */
export function startingPicks(picks: readonly [SeatPick, SeatPick], touched: readonly [boolean, boolean], primary: PlayerSource, pads: readonly number[]): [SeatPick, SeatPick] {
  const out: [SeatPick, SeatPick] = [picks[0], picks[1]];
  const held = (s: PlayerSource): boolean => sameSource(out[0], s) || sameSource(out[1], s);
  const freePad = (): PlayerSource | null => {
    for (const i of pads) if (!held(padSource(i))) return padSource(i);
    return null;
  };
  if (out[0] === null && !touched[0]) {
    const p = normSource(primary);
    out[0] = !held(p) ? p : (freePad() ?? (held(KEYBOARD_LEFT) ? KEYBOARD_RIGHT : KEYBOARD_LEFT));
  }
  if (out[1] === null && !touched[1]) {
    out[1] = freePad() ?? (out[0] !== null && out[0].kind === 'keyboard' ? otherHalf(out[0]) : KEYBOARD_LEFT);
  }
  return out;
}

/**
 * The seat a controller nobody holds takes when A is pressed on it: one that is off (player 1's first), else one still on the
 * half of the keyboard it started with (`touched` false; player 2's first). Null: both players chose what they have, and the
 * controller stays out until one of them picks it.
 */
export function seatForNewPad(picks: readonly [SeatPick, SeatPick], touched: readonly [boolean, boolean]): Seat | null {
  if (picks[0] === null) return 0;
  if (picks[1] === null) return 1;
  if (picks[1].kind === 'keyboard' && !touched[1]) return 1;
  if (picks[0].kind === 'keyboard' && !touched[0]) return 0;
  return null;
}

/** What a seat's device is called: a half of the keyboard is "Keyboard" while the other seat is not on the keyboard too. */
export function keyboardLabel(s: PlayerSource, other: SeatPick): string {
  if (s.kind !== 'keyboard') return '';
  if (other === null || other.kind !== 'keyboard') return 'Keyboard';
  return s.half === 'right' ? 'Keyboard, right side' : 'Keyboard, left side';
}
