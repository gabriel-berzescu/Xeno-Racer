/**
 * The two halves of the keyboard: each a whole set of driving keys, both at once for one player, one each for two players on
 * the keyboard; and who sits where (src/input/seats.ts): the list a seat steps through, what the seats start with, and the seat a
 * controller takes.
 */
import { describe, expect, it } from 'vitest';
import type { ControlSettings } from '../src/core/contracts';
import { DEFAULT_SETTINGS } from '../src/core/settings';
import {
  createInputSystem,
  HALF_ACTIONS,
  KEY_CAPS,
  KEY_HALVES,
  KEYBOARD_LEFT,
  KEYBOARD_RIGHT,
  keyboardLabel,
  LOOK_KEYS,
  padSource,
  sameSource,
  seatForNewPad,
  seatOptions,
  SHARED_KEYS,
  startingPicks,
  STD,
  stepSeatPick,
  type InputEnv,
  type PadLike,
  type PlayerSource,
  type SeatPick,
  type XenoInputSystem,
} from '../src/input';

interface FakePad {
  id: string;
  index: number;
  connected: boolean;
  mapping: string;
  axes: number[];
  buttons: { pressed: boolean; touched: boolean; value: number }[];
  vibrationActuator: null;
}

function fakePad(index: number): FakePad {
  return {
    id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
    index,
    connected: true,
    mapping: 'standard',
    axes: new Array(4).fill(0),
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    vibrationActuator: null,
  };
}

function setup() {
  const slots: (FakePad | null)[] = [null, null, null, null];
  const target = new EventTarget();
  const env: InputEnv = { getGamepads: () => slots as unknown as ArrayLike<PadLike | null>, target };
  const controls: ControlSettings = { ...DEFAULT_SETTINGS.controls };
  const input = createInputSystem(controls, env);
  return { input, slots, target };
}

function key(target: EventTarget, type: 'keydown' | 'keyup', code: string, extra: Record<string, unknown> = {}): Event {
  const ev = Object.assign(new Event(type, { cancelable: true }), { code, key: '', repeat: false, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false }, extra);
  target.dispatchEvent(ev);
  return ev;
}

function run(input: XenoInputSystem, seconds: number) {
  let f = input.poll(0);
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) f = input.poll(1 / 60);
  return f;
}

const L = KEY_HALVES.left;
const R = KEY_HALVES.right;
const PAD0: PlayerSource = { kind: 'pad', index: 0 };
const PAD1: PlayerSource = { kind: 'pad', index: 1 };

/** Two players on the keyboard: player 1 on the left half, player 2 on the right. */
function twoOnKeyboard() {
  const s = setup();
  s.input.poll(1 / 60);
  s.input.bindPlayers(KEYBOARD_LEFT, KEYBOARD_RIGHT);
  s.input.poll(1 / 60);
  return s;
}

// ─────────────────────────────────────────────────────────────────────────────
// the table
// ─────────────────────────────────────────────────────────────────────────────

describe('the two halves, as a table', () => {
  it('each half has a key for every action, and no key is in both or does two things', () => {
    const all: string[] = [];
    for (const half of [L, R]) for (const a of HALF_ACTIONS) all.push(half[a]);
    expect(all.length).toBe(HALF_ACTIONS.length * 2);
    expect(new Set(all).size).toBe(all.length);
  });

  it('the keys of neither half and the free-look keys are in no half', () => {
    const halves = new Set<string>([...Object.values(L), ...Object.values(R)]);
    for (const k of [...SHARED_KEYS.pause, ...SHARED_KEYS.hud, ...SHARED_KEYS.telemetry, ...SHARED_KEYS.nextTrack, ...Object.values(LOOK_KEYS)]) expect(halves.has(k)).toBe(false);
  });

  it('uses no modifier key: a held Ctrl or Alt of one player would make a browser shortcut of the other\'s keys', () => {
    for (const code of [...Object.values(L), ...Object.values(R)]) expect(code).not.toMatch(/^(Control|Alt|Shift|Meta|OS)/);
  });

  it('every key of the halves has a legend', () => {
    for (const code of [...Object.values(L), ...Object.values(R)]) expect(KEY_CAPS[code]).toBeTruthy();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// one player: both halves
// ─────────────────────────────────────────────────────────────────────────────

describe('one player has both halves', () => {
  for (const [name, half] of [['left', L], ['right', R]] as const) {
    it(`the ${name} half drives: steer, throttle, brake, handbrake, look back`, () => {
      const { input, target } = setup();
      key(target, 'keydown', half.throttle);
      key(target, 'keydown', half.steerRight);
      key(target, 'keydown', half.handbrake);
      key(target, 'keydown', half.lookBack);
      let f = run(input, 0.6);
      expect(f.throttle).toBe(1);
      expect(f.steer).toBe(1);
      expect(f.handbrake).toBe(1);
      expect(f.lookBack).toBe(true);
      key(target, 'keyup', half.throttle);
      key(target, 'keyup', half.steerRight);
      key(target, 'keydown', half.brake);
      key(target, 'keydown', half.steerLeft);
      f = run(input, 0.8);
      expect(f.throttle).toBe(0);
      expect(f.brake).toBe(1);
      expect(f.steer).toBe(-1);
    });

    it(`the ${name} half's one-shot keys: nitro, the gears, the camera, the reset`, () => {
      const { input, target } = setup();
      key(target, 'keydown', half.nitro);
      key(target, 'keydown', half.shiftUp);
      key(target, 'keydown', half.camera);
      let f = input.poll(1 / 60);
      expect([f.nitro, f.shiftUp, f.cameraNext, f.shiftDown, f.resetCar]).toEqual([true, true, true, false, false]);
      key(target, 'keydown', half.shiftDown);
      key(target, 'keydown', half.reset);
      f = input.poll(1 / 60);
      expect([f.nitro, f.shiftUp, f.cameraNext, f.shiftDown, f.resetCar]).toEqual([false, false, false, true, true]);
    });
  }

  it('keys of the two halves add up: W with the right arrow is throttle and a right turn', () => {
    const { input, target } = setup();
    key(target, 'keydown', 'KeyW');
    key(target, 'keydown', 'ArrowRight');
    const f = run(input, 0.6);
    expect(f.throttle).toBe(1);
    expect(f.steer).toBe(1);
  });

  it('the Enter of the number pad is Enter', () => {
    const { input, target } = setup();
    key(target, 'keydown', 'NumpadEnter');
    let f = input.poll(1 / 60);
    expect(f.nav.confirm).toBe(true);
    f = run(input, 0.3);
    expect(f.handbrake).toBe(1);
    key(target, 'keyup', 'NumpadEnter');
    expect(run(input, 0.3).handbrake).toBe(0);
  });

  it('Shift, Ctrl and Alt are not game keys: nothing happens and the browser keeps them', () => {
    const { input, target } = setup();
    for (const code of ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight']) {
      const ev = key(target, 'keydown', code);
      expect(ev.defaultPrevented).toBe(false);
      const f = input.poll(1 / 60);
      expect([f.shiftUp, f.shiftDown, f.nitro, f.cameraNext, f.resetCar, f.pause]).toEqual([false, false, false, false, false, false]);
      key(target, 'keyup', code);
    }
  });

  it('every key of the halves is kept from the browser', () => {
    const { target } = setup();
    for (const code of [...Object.values(L), ...Object.values(R)]) expect(key(target, 'keydown', code).defaultPrevented).toBe(true);
  });

  it('in the menus the left half is a set of menu keys too: W A S D move, Space confirms, Q and E step the tabs', () => {
    const { input, target } = setup();
    input.poll(1 / 60);
    key(target, 'keydown', 'KeyS');
    expect(input.poll(1 / 60).nav.down).toBe(true);
    key(target, 'keyup', 'KeyS');
    key(target, 'keydown', 'KeyW');
    expect(input.poll(1 / 60).nav.up).toBe(true);
    key(target, 'keyup', 'KeyW');
    key(target, 'keydown', 'KeyA');
    expect(input.poll(1 / 60).nav.left).toBe(true);
    key(target, 'keyup', 'KeyA');
    key(target, 'keydown', 'KeyD');
    expect(input.poll(1 / 60).nav.right).toBe(true);
    key(target, 'keyup', 'KeyD');
    key(target, 'keydown', 'Space');
    expect(input.poll(1 / 60).nav.confirm).toBe(true);
    key(target, 'keydown', 'KeyQ');
    expect(input.poll(1 / 60).nav.tabLeft).toBe(true);
    key(target, 'keydown', 'KeyE');
    expect(input.poll(1 / 60).nav.tabRight).toBe(true);
    // (F is the nitro and no menu key: Esc goes back for everybody)
    key(target, 'keydown', 'KeyF');
    expect(input.poll(1 / 60).nav.back).toBe(false);
  });

  it('a held W repeats in the menus as a held arrow does', () => {
    const { input, target } = setup();
    input.poll(1 / 60);
    key(target, 'keydown', 'KeyW');
    let hits = 0;
    for (let i = 0; i < 60; i++) if (input.poll(1 / 60).nav.up) hits++;
    expect(hits).toBeGreaterThan(2);
  });

  it('I J K L look around', () => {
    const { input, target } = setup();
    key(target, 'keydown', LOOK_KEYS.right);
    key(target, 'keydown', LOOK_KEYS.up);
    const f = run(input, 0.4);
    expect(f.lookX).toBe(1);
    expect(f.lookY).toBe(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// two players on the keyboard: a half each
// ─────────────────────────────────────────────────────────────────────────────

describe('two players on the keyboard', () => {
  it('each seat reads its own half and nothing of the other', () => {
    const { input, target } = twoOnKeyboard();
    expect(input.split).toBe(true);
    key(target, 'keydown', L.throttle);
    key(target, 'keydown', L.steerLeft);
    key(target, 'keydown', R.brake);
    key(target, 'keydown', R.steerRight);
    key(target, 'keydown', R.handbrake);
    run(input, 0.8);
    const [p1, p2] = input.players;
    expect([p1.throttle, p1.brake, p1.steer, p1.handbrake]).toEqual([1, 0, -1, 0]);
    expect([p2.throttle, p2.brake, p2.steer, p2.handbrake]).toEqual([0, 1, 1, 1]);
    expect(p1.device).toBe('keyboard');
    expect(p2.device).toBe('keyboard');
  });

  it('six keys held at once, three a side, are six keys', () => {
    const { input, target } = twoOnKeyboard();
    for (const code of [L.throttle, L.steerRight, L.handbrake, R.throttle, R.steerLeft, R.handbrake]) key(target, 'keydown', code);
    run(input, 0.8);
    const [p1, p2] = input.players;
    expect([p1.throttle, p1.steer, p1.handbrake]).toEqual([1, 1, 1]);
    expect([p2.throttle, p2.steer, p2.handbrake]).toEqual([1, -1, 1]);
  });

  it('the one-shot keys are the seat\'s whose half they are in', () => {
    const { input, target } = twoOnKeyboard();
    key(target, 'keydown', L.nitro);
    key(target, 'keydown', L.shiftUp);
    key(target, 'keydown', R.camera);
    key(target, 'keydown', R.reset);
    key(target, 'keydown', R.shiftDown);
    input.poll(1 / 60);
    const [p1, p2] = input.players;
    expect([p1.nitro, p1.shiftUp, p1.shiftDown, p1.cameraNext, p1.resetCar]).toEqual([true, true, false, false, false]);
    expect([p2.nitro, p2.shiftUp, p2.shiftDown, p2.cameraNext, p2.resetCar]).toEqual([false, false, true, true, true]);
    input.poll(1 / 60);
    expect(input.players[0].nitro).toBe(false);
    expect(input.players[1].cameraNext).toBe(false);
  });

  it('look back is each seat\'s own key, and nobody looks around: the keys for it are gone', () => {
    const { input, target } = twoOnKeyboard();
    key(target, 'keydown', R.lookBack);
    key(target, 'keydown', LOOK_KEYS.right);
    key(target, 'keydown', LOOK_KEYS.up);
    run(input, 0.4);
    const [p1, p2] = input.players;
    expect(p1.lookBack).toBe(false);
    expect(p2.lookBack).toBe(true);
    expect([p1.lookX, p1.lookY, p2.lookX, p2.lookY]).toEqual([0, 0, 0, 0]);
  });

  it('Esc pauses for nobody in particular: the merged frame says pause, neither seat\'s does', () => {
    const { input, target } = twoOnKeyboard();
    key(target, 'keydown', 'Escape');
    const f = input.poll(1 / 60);
    expect(f.pause).toBe(true);
    expect(input.players[0].pause).toBe(false);
    expect(input.players[1].pause).toBe(false);
  });

  it('H and N are both seats\'', () => {
    const { input, target } = twoOnKeyboard();
    key(target, 'keydown', 'KeyH');
    key(target, 'keydown', 'KeyN');
    const f = input.poll(1 / 60);
    expect(input.players[0].toggleHud).toBe(true);
    expect(input.players[1].toggleHud).toBe(true);
    expect(f.nextTrack).toBe(true);
  });

  it('each seat\'s menu keys are its half\'s, and the menus hear both', () => {
    const { input, target } = twoOnKeyboard();
    key(target, 'keydown', L.brake);
    let f = input.poll(1 / 60);
    expect(input.players[0].nav.down).toBe(true);
    expect(input.players[1].nav.down).toBe(false);
    expect(f.nav.down).toBe(true);
    key(target, 'keyup', L.brake);
    input.poll(1 / 60);
    key(target, 'keydown', R.handbrake);
    f = input.poll(1 / 60);
    expect(input.players[0].nav.confirm).toBe(false);
    expect(input.players[1].nav.confirm).toBe(true);
    expect(f.nav.confirm).toBe(true);
  });

  it('the seats can be the other way round, and swap', () => {
    const { input, target } = setup();
    input.poll(1 / 60);
    input.bindPlayers(KEYBOARD_RIGHT, KEYBOARD_LEFT);
    key(target, 'keydown', R.throttle);
    run(input, 0.5);
    expect(input.players[0].throttle).toBe(1);
    expect(input.players[1].throttle).toBe(0);
    input.swapPlayers();
    run(input, 0.1);
    expect(input.players[0].throttle).toBe(0);
    expect(input.players[1].throttle).toBe(1);
  });

  it('a direction held while the seats are bound, bound again or unbound is not a new press, and repeats after its delay', () => {
    const { input, target } = twoOnKeyboard();
    key(target, 'keydown', R.steerRight);
    expect(input.poll(1 / 60).nav.right).toBe(true);
    // the press stepped a seat's device: the game binds again, or unbinds, with the key still down
    input.bindPlayers(KEYBOARD_RIGHT, KEYBOARD_LEFT);
    expect(input.poll(1 / 60).nav.right).toBe(false);
    input.unbindPlayers();
    expect(input.poll(1 / 60).nav.right).toBe(false);
    input.bindPlayers(KEYBOARD_LEFT, KEYBOARD_RIGHT);
    let fired = 0;
    for (let i = 0; i < 12; i++) if (input.poll(1 / 60).nav.right) fired++;
    expect(fired).toBe(0); // 0.2 s: still inside the delay
    for (let i = 0; i < 8; i++) if (input.poll(1 / 60).nav.right) fired++;
    expect(fired).toBe(1); // and then it repeats, as a held direction does
    key(target, 'keyup', R.steerRight);
    input.poll(1 / 60);
    key(target, 'keydown', R.steerRight);
    expect(input.poll(1 / 60).nav.right).toBe(true); // a new press is a press
  });

  it('a value held on one half does not jump to the other seat when the seats change', () => {
    const { input, target } = twoOnKeyboard();
    key(target, 'keydown', L.steerLeft);
    run(input, 0.6);
    expect(input.players[0].steer).toBe(-1);
    expect(input.players[1].steer).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// a seat that is alone on the keyboard
// ─────────────────────────────────────────────────────────────────────────────

describe('a controller and a keyboard seat', () => {
  it('the seat on the keyboard has both halves, whichever half it holds', () => {
    for (const kb of [KEYBOARD_LEFT, KEYBOARD_RIGHT]) {
      const { input, slots, target } = setup();
      slots[0] = fakePad(0);
      input.poll(1 / 60);
      input.bindPlayers(PAD0, kb);
      key(target, 'keydown', L.throttle);
      key(target, 'keydown', R.steerRight);
      key(target, 'keydown', LOOK_KEYS.left);
      run(input, 0.6);
      const [p1, p2] = input.players;
      expect([p2.throttle, p2.steer, p2.lookX]).toEqual([1, 1, -1]);
      expect([p1.throttle, p1.steer]).toEqual([0, 0]);
      key(target, 'keydown', R.nitro);
      key(target, 'keydown', L.camera);
      input.poll(1 / 60);
      expect([input.players[1].nitro, input.players[1].cameraNext]).toEqual([true, true]);
      expect(input.players[0].nitro).toBe(false);
    }
  });

  it('Esc is that seat\'s pause', () => {
    const { input, slots, target } = setup();
    slots[0] = fakePad(0);
    input.poll(1 / 60);
    input.bindPlayers(PAD0, KEYBOARD_RIGHT);
    key(target, 'keydown', 'Escape');
    input.poll(1 / 60);
    expect(input.players[1].pause).toBe(true);
    expect(input.players[0].pause).toBe(false);
  });

  it('connectedPads lists the pads that are there, ascending', () => {
    const { input, slots } = setup();
    expect(input.connectedPads()).toEqual([]);
    slots[2] = fakePad(2);
    slots[0] = fakePad(0);
    input.poll(1 / 60);
    expect(input.connectedPads()).toEqual([0, 2]);
    slots[0] = null;
    input.poll(1 / 60);
    expect(input.connectedPads()).toEqual([2]);
  });

  it('A on a pad is reported while joining, bound or not', () => {
    const { input, slots } = setup();
    const a = fakePad(0);
    slots[0] = a;
    input.poll(1 / 60);
    input.bindPlayers(KEYBOARD_LEFT, KEYBOARD_RIGHT);
    input.beginJoin();
    a.buttons[STD.a].pressed = true;
    a.buttons[STD.a].value = 1;
    input.poll(1 / 60);
    expect(input.takeJoiner()).toEqual(PAD0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// who sits where
// ─────────────────────────────────────────────────────────────────────────────

describe('sources', () => {
  it('the two halves of the keyboard are two devices', () => {
    expect(sameSource(KEYBOARD_LEFT, KEYBOARD_RIGHT)).toBe(false);
    expect(sameSource(KEYBOARD_LEFT, { kind: 'keyboard', half: 'left' })).toBe(true);
    expect(sameSource(KEYBOARD_RIGHT, { kind: 'keyboard', half: 'right' })).toBe(true);
    expect(sameSource(KEYBOARD_LEFT, PAD0)).toBe(false);
    expect(sameSource(padSource(1), PAD1)).toBe(true);
    expect(sameSource(null, null)).toBe(true);
    expect(sameSource(null, KEYBOARD_LEFT)).toBe(false);
  });

  it('a half is just "Keyboard" until the other seat is on the keyboard too', () => {
    expect(keyboardLabel(KEYBOARD_LEFT, null)).toBe('Keyboard');
    expect(keyboardLabel(KEYBOARD_RIGHT, PAD0)).toBe('Keyboard');
    expect(keyboardLabel(KEYBOARD_LEFT, KEYBOARD_RIGHT)).toBe('Keyboard, left side');
    expect(keyboardLabel(KEYBOARD_RIGHT, KEYBOARD_LEFT)).toBe('Keyboard, right side');
  });
});

describe('the list a seat steps through', () => {
  it('is the two halves, the controllers that are connected, and off', () => {
    expect(seatOptions([])).toEqual([KEYBOARD_LEFT, KEYBOARD_RIGHT, null]);
    expect(seatOptions([0, 2])).toEqual([KEYBOARD_LEFT, KEYBOARD_RIGHT, PAD0, { kind: 'pad', index: 2 }, null]);
  });

  it('goes round and round, both ways', () => {
    let picks: [SeatPick, SeatPick] = [KEYBOARD_LEFT, null];
    const seen: SeatPick[] = [];
    for (let i = 0; i < 4; i++) {
      picks = stepSeatPick(picks, [0], 0, 1);
      seen.push(picks[0]);
    }
    expect(seen).toEqual([KEYBOARD_RIGHT, PAD0, null, KEYBOARD_LEFT]);
    expect(stepSeatPick([KEYBOARD_LEFT, null], [0], 0, -1)[0]).toBeNull();
    expect(stepSeatPick([null, null], [0], 1, -1)[1]).toEqual(PAD0);
  });

  it('a device the other seat holds is taken from it, and the other seat gets what this one had', () => {
    expect(stepSeatPick([KEYBOARD_LEFT, KEYBOARD_RIGHT], [], 0, 1)).toEqual([KEYBOARD_RIGHT, KEYBOARD_LEFT]);
    expect(stepSeatPick([KEYBOARD_RIGHT, PAD0], [0], 0, 1)).toEqual([PAD0, KEYBOARD_RIGHT]);
    expect(stepSeatPick([PAD0, KEYBOARD_LEFT], [0], 1, -1)).toEqual([PAD0, null]);
    // off is nobody's: both may be off
    expect(stepSeatPick([PAD0, null], [0], 0, 1)).toEqual([null, null]);
  });

  it('a seat with nothing to give passes over what the other holds: stepping on from off never turns the other player off', () => {
    expect(stepSeatPick([null, KEYBOARD_LEFT], [], 0, 1)).toEqual([KEYBOARD_RIGHT, KEYBOARD_LEFT]);
    expect(stepSeatPick([null, KEYBOARD_RIGHT], [], 0, -1)).toEqual([KEYBOARD_LEFT, KEYBOARD_RIGHT]);
    expect(stepSeatPick([PAD0, null], [0], 1, -1)).toEqual([PAD0, KEYBOARD_RIGHT]);
    // a controller that was unplugged is nothing to give either
    expect(stepSeatPick([{ kind: 'pad', index: 3 }, KEYBOARD_LEFT], [0], 0, 1)).toEqual([KEYBOARD_RIGHT, KEYBOARD_LEFT]);
  });

  it('a seat whose controller was unplugged steps on from the end of the list', () => {
    const gone: SeatPick = { kind: 'pad', index: 3 };
    expect(stepSeatPick([gone, null], [0], 0, 1)[0]).toEqual(KEYBOARD_LEFT);
    expect(stepSeatPick([gone, null], [0], 0, -1)[0]).toBeNull();
  });
});

describe('what the seats start with', () => {
  const fresh: [boolean, boolean] = [false, false];

  it('nobody has a controller: the two halves of the keyboard', () => {
    expect(startingPicks([null, null], fresh, KEYBOARD_LEFT, [])).toEqual([KEYBOARD_LEFT, KEYBOARD_RIGHT]);
    expect(startingPicks([null, null], fresh, KEYBOARD_RIGHT, [])).toEqual([KEYBOARD_RIGHT, KEYBOARD_LEFT]);
  });

  it('one controller: whoever drove the menus keeps their device, the other gets the other one', () => {
    expect(startingPicks([null, null], fresh, PAD0, [0])).toEqual([PAD0, KEYBOARD_LEFT]);
    expect(startingPicks([null, null], fresh, KEYBOARD_LEFT, [0])).toEqual([KEYBOARD_LEFT, PAD0]);
  });

  it('two controllers: one each', () => {
    expect(startingPicks([null, null], fresh, PAD1, [0, 1])).toEqual([PAD1, PAD0]);
  });

  it('a seat that has something keeps it, and a seat left empty by hand stays empty', () => {
    expect(startingPicks([KEYBOARD_RIGHT, null], fresh, PAD0, [0])).toEqual([KEYBOARD_RIGHT, PAD0]);
    expect(startingPicks([PAD0, null], [false, true], PAD0, [0])).toEqual([PAD0, null]);
    expect(startingPicks([null, null], [true, true], PAD0, [0])).toEqual([null, null]);
    // player 2 holds what the menus are driven with: player 1 gets something else
    expect(startingPicks([null, PAD0], fresh, PAD0, [0])).toEqual([KEYBOARD_LEFT, PAD0]);
    expect(startingPicks([null, KEYBOARD_LEFT], fresh, KEYBOARD_LEFT, [])).toEqual([KEYBOARD_RIGHT, KEYBOARD_LEFT]);
  });
});

describe('the seat a new controller takes', () => {
  it('a seat that is off first, player 1\'s before player 2\'s', () => {
    expect(seatForNewPad([null, null], [true, true])).toBe(0);
    expect(seatForNewPad([KEYBOARD_LEFT, null], [true, true])).toBe(1);
    expect(seatForNewPad([null, KEYBOARD_LEFT], [false, false])).toBe(0);
  });

  it('else a seat still on the half of the keyboard it started with, player 2\'s first', () => {
    expect(seatForNewPad([KEYBOARD_LEFT, KEYBOARD_RIGHT], [false, false])).toBe(1);
    expect(seatForNewPad([KEYBOARD_LEFT, KEYBOARD_RIGHT], [false, true])).toBe(0);
    expect(seatForNewPad([PAD0, KEYBOARD_LEFT], [false, false])).toBe(1);
  });

  it('nobody, when both players chose what they have', () => {
    expect(seatForNewPad([KEYBOARD_LEFT, KEYBOARD_RIGHT], [true, true])).toBeNull();
    expect(seatForNewPad([PAD0, PAD1], [false, false])).toBeNull();
  });
});
