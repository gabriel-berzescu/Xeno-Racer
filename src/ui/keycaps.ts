/**
 * The keys of the keyboard as the menus draw them: what is printed on each (the player's own layout where the browser tells,
 * a US keyboard otherwise) and where the keys of a half sit in its picture.
 *
 * The game reads keys by where they are (`KeyboardEvent.code`), so the halves are in the same place on every keyboard, but the
 * letters on them are not: the key the table calls KeyQ is an A on a French keyboard, KeyW a Z, and the key beside Enter is
 * anything at all. Chrome and Edge can say what the layout prints (`navigator.keyboard.getLayoutMap()`, asynchronous, absent in
 * other browsers and refused in some frames); the answer here is the US table at once, and the layout's own when it arrives.
 */
import type { KeyboardHalf } from '../core/contracts';
import { KEY_CAPS, type HalfAction } from '../input/bindings';

/** The part of a `KeyboardLayoutMap` this reads. */
export interface LayoutMap {
  get(code: string): string | undefined;
}

/**
 * What is printed on the key `code`, given the layout's map (null: not known). The map only has the keys that write something
 * (letters, digits, punctuation), in lower case: a letter is shown as the capital a key cap carries. Space, Enter, the arrows
 * and the like are not in it and keep the table's words.
 */
export function capOf(code: string, layout: LayoutMap | null): string {
  const own = layout?.get(code);
  if (own && own.trim()) {
    const up = own.toUpperCase();
    // (a letter whose capital is two letters, the German sharp s, stays as it is)
    return up.length === own.length ? up : own;
  }
  return KEY_CAPS[code] ?? code.replace(/^Key|^Digit/, '');
}

// ── the layout of this keyboard, asked once and kept ──

let layout: LayoutMap | null = null;
let signature = '';
const listeners = new Set<() => void>();

/** What is printed on the key `code` on the player's keyboard, as far as is known right now. */
export const keyCap = (code: string): string => capOf(code, layout);

/** Call `cb` when the legends change (the layout's map arrived, or the player switched layout). Returns the way to stop. */
export function onKeyCaps(cb: () => void): () => void {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}

/** The codes whose legend the menus show: enough to tell one layout from another. */
const WATCHED = Object.keys(KEY_CAPS);

function adopt(map: LayoutMap | null): void {
  const sig = map ? WATCHED.map((c) => map.get(c) ?? '').join('\u0001') : '';
  if (sig === signature) return;
  signature = sig;
  layout = map;
  for (const cb of [...listeners]) cb();
}

interface KeyboardApi {
  getLayoutMap?: () => Promise<LayoutMap>;
  addEventListener?: (type: string, cb: () => void) => void;
}

let hooked = false;

/**
 * Ask the browser what this keyboard prints. Safe to call often (a screen calls it when it opens, so a layout switched since is
 * picked up): nothing happens where the browser cannot tell, and the listeners only hear of a real change.
 */
export function loadKeyCaps(): void {
  let kb: KeyboardApi | undefined;
  try {
    kb = (navigator as unknown as { keyboard?: KeyboardApi }).keyboard;
  } catch {
    return;
  }
  if (!kb || typeof kb.getLayoutMap !== 'function') return;
  if (!hooked && typeof kb.addEventListener === 'function') {
    hooked = true;
    try {
      kb.addEventListener('layoutchange', () => loadKeyCaps());
    } catch {
      /* not an event target here */
    }
  }
  try {
    kb.getLayoutMap().then(
      (map) => adopt(map),
      () => {
        /* refused (a frame without the permission): the US table stands */
      },
    );
  } catch {
    /* the same */
  }
}

// ── where the keys of a half sit ──

/** A key's cell in the grid of its half: column and row from 0, and how many columns wide. */
export interface KeyCell {
  c: number;
  r: number;
  w: number;
}

export interface HalfGrid {
  cols: number;
  rows: number;
  /** A column that holds no key and is drawn narrow: the space between two blocks of keys. */
  spacer?: number;
  keys: Record<HalfAction, KeyCell>;
}

const cell = (c: number, r: number, w = 1): KeyCell => ({ c, r, w });

/**
 * Each half drawn as it lies under the hand, four rows deep. Left: the gears either side of the throttle, reset beside them;
 * the steering and the brake under them, nitro at the end of the row; camera and look back below; the handbrake under the thumb.
 * Right: the gears and reset in the row above, nitro and the handbrake (Enter) under them, camera and look back below, and the
 * four arrows in their own block, a column apart.
 */
export const HALF_GRID: Record<KeyboardHalf, HalfGrid> = {
  left: {
    cols: 4,
    rows: 4,
    keys: {
      shiftDown: cell(0, 0), throttle: cell(1, 0), shiftUp: cell(2, 0), reset: cell(3, 0),
      steerLeft: cell(0, 1), brake: cell(1, 1), steerRight: cell(2, 1), nitro: cell(3, 1),
      camera: cell(2, 2), lookBack: cell(3, 2),
      handbrake: cell(1, 3, 3),
    },
  },
  right: {
    cols: 7,
    rows: 4,
    spacer: 3,
    keys: {
      shiftDown: cell(0, 0), shiftUp: cell(1, 0), reset: cell(2, 0),
      nitro: cell(0, 1), handbrake: cell(1, 1, 2),
      camera: cell(0, 2), lookBack: cell(1, 2),
      throttle: cell(5, 2),
      steerLeft: cell(4, 3), brake: cell(5, 3), steerRight: cell(6, 3),
    },
  },
};
