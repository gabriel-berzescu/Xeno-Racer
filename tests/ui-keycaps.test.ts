/**
 * The keys as the menus draw them (src/ui/keycaps.ts): what is printed on a key, from the player's own layout where the browser
 * tells and from the US table where it does not, and where the keys of each half of the keyboard sit in its picture.
 */
import { describe, expect, it } from 'vitest';
import { HALF_ACTIONS, KEY_CAPS, KEY_HALVES, LOOK_KEYS, SHARED_KEYS } from '../src/input/bindings';
import { capOf, HALF_GRID, keyCap, loadKeyCaps, onKeyCaps } from '../src/ui/keycaps';

/** What a French keyboard answers for the keys the game uses (lower case, as the browser gives it). */
const AZERTY = new Map(Object.entries({ KeyQ: 'a', KeyW: 'z', KeyA: 'q', KeyZ: 'w', KeyS: 's', KeyD: 'd', KeyE: 'e', KeyF: 'f', KeyR: 'r', KeyC: 'c', KeyV: 'v', Quote: 'ù', BracketLeft: '^', BracketRight: '$', Period: ':', Slash: '!' }));

describe('what is printed on a key', () => {
  it('is the US table while the layout is not known', () => {
    expect(capOf('KeyW', null)).toBe('W');
    expect(capOf('Quote', null)).toBe("'");
    expect(capOf('BracketLeft', null)).toBe('[');
    expect(capOf('ArrowLeft', null)).toBe('Left');
    expect(capOf('Space', null)).toBe('Space');
    expect(capOf('Escape', null)).toBe('Esc');
  });

  it('is the layout\'s own where the browser tells, a letter as its capital', () => {
    expect(capOf('KeyQ', AZERTY)).toBe('A');
    expect(capOf('KeyW', AZERTY)).toBe('Z');
    expect(capOf('KeyA', AZERTY)).toBe('Q');
    expect(capOf('Quote', AZERTY)).toBe('Ù');
    expect(capOf('BracketLeft', AZERTY)).toBe('^');
    expect(capOf('BracketRight', AZERTY)).toBe('$');
    expect(capOf('Period', AZERTY)).toBe(':');
    expect(capOf('Slash', AZERTY)).toBe('!');
  });

  it('keeps the table\'s word for a key the layout says nothing about: Space, Enter, the arrows, Backspace, Esc', () => {
    for (const code of ['Space', 'Enter', 'Backspace', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) expect(capOf(code, AZERTY)).toBe(KEY_CAPS[code]);
    // (and for a key the map has only as blank)
    expect(capOf('KeyH', new Map([['KeyH', ' ']]))).toBe('H');
  });

  it('leaves a letter whose capital is two letters as it is', () => {
    expect(capOf('Minus', new Map([['Minus', 'ß']]))).toBe('ß');
  });

  it('has something to show for a key that is in neither', () => {
    expect(capOf('KeyM', null)).toBe('M');
    expect(capOf('Digit4', null)).toBe('4');
    expect(capOf('F5', null)).toBe('F5');
  });

  it('has a US legend for every key the game uses', () => {
    const codes = [...Object.values(KEY_HALVES.left), ...Object.values(KEY_HALVES.right), ...Object.values(SHARED_KEYS).flat(), ...Object.values(LOOK_KEYS)];
    for (const code of codes) expect(KEY_CAPS[code], code).toBeTruthy();
  });

  it('answers at once, and asking the browser where there is none changes nothing', () => {
    let heard = 0;
    const stop = onKeyCaps(() => heard++);
    expect(() => loadKeyCaps()).not.toThrow();
    expect(keyCap('KeyW')).toBe('W');
    expect(heard).toBe(0);
    stop();
  });
});

describe('where the keys of a half sit', () => {
  for (const half of ['left', 'right'] as const) {
    it(`the ${half} half: every action has a cell of its own, inside the grid and off the spacer`, () => {
      const g = HALF_GRID[half];
      const taken = new Set<string>();
      for (const action of HALF_ACTIONS) {
        const at = g.keys[action];
        expect(at, action).toBeDefined();
        expect(at.w).toBeGreaterThanOrEqual(1);
        expect(at.r).toBeGreaterThanOrEqual(0);
        expect(at.r).toBeLessThan(g.rows);
        expect(at.c).toBeGreaterThanOrEqual(0);
        expect(at.c + at.w).toBeLessThanOrEqual(g.cols);
        for (let c = at.c; c < at.c + at.w; c++) {
          const key = `${c}:${at.r}`;
          expect(taken.has(key), `${action} overlaps at ${key}`).toBe(false);
          taken.add(key);
          expect(c).not.toBe(g.spacer);
        }
      }
      expect(Object.keys(g.keys).sort()).toEqual([...HALF_ACTIONS].sort());
    });
  }

  it('the steering keys lie as they do under the hand: left of the brake and right of it, the throttle above', () => {
    for (const half of ['left', 'right'] as const) {
      const k = HALF_GRID[half].keys;
      expect(k.steerLeft.r).toBe(k.brake.r);
      expect(k.steerRight.r).toBe(k.brake.r);
      expect(k.steerLeft.c).toBe(k.brake.c - 1);
      expect(k.steerRight.c).toBe(k.brake.c + 1);
      expect(k.throttle.c).toBe(k.brake.c);
      expect(k.throttle.r).toBe(k.brake.r - 1);
    }
  });
});
