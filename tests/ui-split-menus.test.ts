/**
 * The menus of split screen (src/ui/model.ts): what the setup wizard turns into with two players, the players step (who drives
 * with what, who races, and the race that makes), the head-to-head of the results and the lines of the pause menu. Pure logic:
 * the DOM screens that draw it are checked by eye.
 */
import { describe, expect, it } from 'vitest';
import type { PlayersInfo, SeatDevice, SplitDuel, TrackInfo } from '../src/core/contracts';
import { DEFAULT_SETTINGS } from '../src/core/settings';
import { MAX_SPLIT_OPPONENTS } from '../src/core/split';
import { CARS } from '../src/cars';
import {
  buildRaceConfig,
  contrastLivery,
  defaultSetup,
  duelMargin,
  duelSummary,
  duelTitle,
  KEYBOARD_SHARE_NOTE,
  keyboardHolder,
  lapRows,
  LIVERY_PRESETS,
  missingPadLine,
  opponentsMax,
  parseDuelGap,
  pauseOwnerLine,
  playersNow,
  playersView,
  NAME_MAX,
  possessive,
  seatDeviceLabel,
  seatName,
  seatsOn,
  SETTINGS_TABS,
  SETUP_STEPS,
  setupStepLabel,
  setupSteps,
  SPLIT_BLURB,
  SPLIT_SETUP_STEPS,
  splitAllowed,
  stepSeat,
} from '../src/ui/model';

const TRACKS: TrackInfo[] = [
  { id: 'a', name: 'Alpha', location: 'Here', description: '', difficulty: 2, defaultLaps: 5, defaultTimeOfDay: 'golden', lengthHint: 5000, color: '#fff' },
  { id: 'b', name: 'Beta', location: 'There', description: '', difficulty: 4, defaultLaps: 3, defaultTimeOfDay: 'night', lengthHint: 3000, color: '#f0f' },
];

const info = (over: Partial<PlayersInfo> = {}): PlayersInfo => ({ devices: ['Logitech Gamepad F310', null], seats: [{ kind: 'pad', name: 'Logitech Gamepad F310', present: true }, { kind: 'off' }], pads: 1, joined: false, owner: null, missing: null, ...over });

describe('two players in the setup', () => {
  it('only a race and free roam can have a second player', () => {
    expect(splitAllowed('race')).toBe(true);
    expect(splitAllowed('freeRoam')).toBe(true);
    expect(splitAllowed('timeTrial')).toBe(false);
    expect(splitAllowed('championship')).toBe(false);
  });

  it('opens with one player unless asked for two, and a time trial or a championship stays at one', () => {
    expect(defaultSetup('race', TRACKS, CARS).players).toBe(1);
    expect(defaultSetup('race', TRACKS, CARS, { players: 2 }).players).toBe(2);
    expect(defaultSetup('freeRoam', TRACKS, CARS, { players: 2 }).players).toBe(2);
    expect(defaultSetup('timeTrial', TRACKS, CARS, { players: 2 }).players).toBe(1);
    expect(defaultSetup('championship', TRACKS, CARS, { players: 2 }).players).toBe(1);
    // the count asked for sticks to the state it came from, but a mode that cannot have two forces one
    const split = defaultSetup('race', TRACKS, CARS, { players: 2 });
    expect(playersNow(split)).toBe(2);
    expect(playersNow({ ...split, mode: 'timeTrial' })).toBe(1);
  });

  it('carries a one-player setup\'s opponents over to two players no higher than a grid of two humans has room for', () => {
    // a one-player race with the full eleven opponents, then the Split screen entry of the main menu
    expect(defaultSetup('race', TRACKS, CARS, { opponents: 11 }).opponents).toBe(11);
    const two = defaultSetup('race', TRACKS, CARS, { opponents: 11, players: 2 });
    expect(two.opponents).toBe(MAX_SPLIT_OPPONENTS);
    expect(two.opponents).toBe(opponentsMax(two));
    expect(defaultSetup('freeRoam', TRACKS, CARS, { opponents: 11, players: 2 }).opponents).toBe(0);
    // fewer than the limit stay as they were
    expect(defaultSetup('race', TRACKS, CARS, { opponents: 4, players: 2 }).opponents).toBe(4);
  });

  it('the second player drives the next car along, in a livery that contrasts with the first', () => {
    const s = defaultSetup('race', TRACKS, CARS);
    expect(s.car2Index).toBe(1 % CARS.length);
    const last = defaultSetup('race', TRACKS, CARS, { carIndex: CARS.length - 1 });
    expect(last.car2Index).toBe(0); // wraps
    const factory = LIVERY_PRESETS.findIndex((p) => p.id === 'factory');
    const pink = LIVERY_PRESETS.findIndex((p) => p.id === 'pink');
    const teal = LIVERY_PRESETS.findIndex((p) => p.id === 'teal');
    expect(contrastLivery(factory)).toBe(pink);
    expect(contrastLivery(pink)).toBe(teal);
    expect(contrastLivery(teal)).toBe(pink);
    expect(s.liveryIndex2).toBe(pink);
    // what they picked is kept when the setup is opened again
    const again = defaultSetup('race', TRACKS, CARS, { ...s, car2Index: 3, liveryIndex2: 7 });
    expect(again.car2Index).toBe(3);
    expect(again.liveryIndex2).toBe(7);
    // and never points off the end of the roster
    expect(defaultSetup('race', TRACKS, CARS, { car2Index: 99 }).car2Index).toBe(CARS.length - 1);
  });

  it('two players add the players step and a car step each, the cars last; one player and a championship keep three, the car last', () => {
    expect(SETUP_STEPS).toEqual(['track', 'race', 'car']);
    expect(setupSteps(defaultSetup('race', TRACKS, CARS))).toEqual(SETUP_STEPS);
    // (the Players row is on the race step: the steps it adds come after it)
    expect(setupSteps(defaultSetup('race', TRACKS, CARS, { players: 2 }))).toEqual(['track', 'race', 'players', 'car', 'car2']);
    expect(SPLIT_SETUP_STEPS).toEqual(['track', 'race', 'players', 'car', 'car2']);
    expect(setupSteps({ mode: 'championship', players: 2 })).toEqual(SETUP_STEPS);
    expect(setupSteps({ mode: 'timeTrial', players: 2 })).toEqual(SETUP_STEPS);
  });

  it('a seat that is off has no car step, and with both off the players step is the last', () => {
    const two = defaultSetup('race', TRACKS, CARS, { players: 2 });
    expect(setupSteps(two, [true, true])).toEqual(SPLIT_SETUP_STEPS);
    expect(setupSteps(two, [true, false])).toEqual(['track', 'race', 'players', 'car']);
    expect(setupSteps(two, [false, true])).toEqual(['track', 'race', 'players', 'car2']);
    expect(setupSteps(two, [false, false])).toEqual(['track', 'race', 'players']);
    // the seats are a matter of two players: a setup for one has its three steps whatever they say
    expect(setupSteps(defaultSetup('race', TRACKS, CARS), [false, false])).toEqual(SETUP_STEPS);
    expect(setupSteps({ mode: 'timeTrial', players: 2 }, [false, true])).toEqual(SETUP_STEPS);
  });

  it('labels the steps for one player and for two, and knows whose car a step picks', () => {
    expect(SETUP_STEPS.map((s) => setupStepLabel(s, 1))).toEqual(['Track', 'Race', 'Car']);
    expect(SPLIT_SETUP_STEPS.map((s) => setupStepLabel(s, 2))).toEqual(['Track', 'Race', 'Players', 'P1 car', 'P2 car']);
    expect(SPLIT_SETUP_STEPS.map(stepSeat)).toEqual([0, 0, 0, 0, 1]);
  });

  it('names the drivers: the settings\' own, never empty', () => {
    expect(seatName(DEFAULT_SETTINGS, 0)).toBe('Player 1');
    expect(seatName(DEFAULT_SETTINGS, 1)).toBe('Player 2');
    expect(seatName({ playerName: '  ', player2Name: '' }, 0)).toBe('You');
    expect(seatName({ playerName: 'A', player2Name: '  Sam ' }, 1)).toBe('Sam');
  });
});

describe('the race config of two players', () => {
  const two = (over = {}) => ({ ...defaultSetup('race', TRACKS, CARS, { players: 2 }), ...over });

  it('one player: no second player in the config, as ever', () => {
    const c = buildRaceConfig(defaultSetup('race', TRACKS, CARS), TRACKS, CARS, 'Alex');
    expect('player2' in c).toBe(false);
    expect(c.livery).toMatchObject({ driver: 'Alex' });
  });

  it('two players: the second one\'s car and name ride along', () => {
    const s = two({ carIndex: 0, car2Index: 2, liveryIndex2: LIVERY_PRESETS.findIndex((p) => p.id === 'pink') });
    const c = buildRaceConfig(s, TRACKS, CARS, 'Alex', 7, 'Sam');
    expect(c.mode).toBe('race');
    expect(c.carId).toBe(CARS[0].id);
    expect(c.player2?.carId).toBe(CARS[2].id);
    expect(c.player2?.livery).toMatchObject({ primary: LIVERY_PRESETS.find((p) => p.id === 'pink')!.livery!.primary, driver: 'Sam' });
    expect(c.livery).toMatchObject({ driver: 'Alex' });
  });

  it('a blank second name is "Player 2"', () => {
    expect(buildRaceConfig(two(), TRACKS, CARS, 'Alex', 7).player2?.livery?.driver).toBe('Player 2');
    expect(buildRaceConfig(two(), TRACKS, CARS, 'Alex', 7, '   ').player2?.livery?.driver).toBe('Player 2');
  });

  it('the grid has room for ten opponents beside two players, eleven beside one', () => {
    expect(opponentsMax(two())).toBe(MAX_SPLIT_OPPONENTS);
    expect(opponentsMax(defaultSetup('race', TRACKS, CARS))).toBe(11);
    expect(buildRaceConfig(two({ opponents: 11 }), TRACKS, CARS, 'X').opponents).toBe(10);
    expect(buildRaceConfig(two({ opponents: 99 }), TRACKS, CARS, 'X').opponents).toBe(10);
    expect(buildRaceConfig(two({ opponents: 4 }), TRACKS, CARS, 'X').opponents).toBe(4);
    expect(buildRaceConfig({ ...defaultSetup('race', TRACKS, CARS), opponents: 11 }, TRACKS, CARS, 'X').opponents).toBe(11);
  });

  it('free roam can have two players (and no opponents); a time trial and a championship cannot', () => {
    const fr = buildRaceConfig({ ...defaultSetup('freeRoam', TRACKS, CARS, { players: 2 }), opponents: 5 }, TRACKS, CARS, 'X', 7, 'Y');
    expect(fr).toMatchObject({ mode: 'freeRoam', opponents: 0, startPosition: 'pole' });
    expect(fr.player2?.livery?.driver).toBe('Y');
    const tt = buildRaceConfig({ ...defaultSetup('timeTrial', TRACKS, CARS), players: 2 }, TRACKS, CARS, 'X', 7, 'Y');
    expect('player2' in tt).toBe(false);
    const ch = buildRaceConfig({ ...defaultSetup('championship', TRACKS, CARS), players: 2 }, TRACKS, CARS, 'X', 7, 'Y');
    expect('player2' in ch).toBe(false);
  });

  it('has a line for the main menu, which does not ask for two controllers: the keyboard seats two', () => {
    expect(SPLIT_BLURB.length).toBeGreaterThan(20);
    expect(SPLIT_BLURB).not.toMatch(/two controllers/i);
    expect(SPLIT_BLURB).toMatch(/keyboard/i);
  });
});

describe('the race config of who really races', () => {
  const pink = LIVERY_PRESETS.findIndex((p) => p.id === 'pink');
  const state = (over = {}) => ({ ...defaultSetup('race', TRACKS, CARS, { players: 2 }), carIndex: 0, car2Index: 2, liveryIndex2: pink, ...over });
  const build = (seats: readonly [boolean, boolean], over = {}) => buildRaceConfig(state(over), TRACKS, CARS, 'Alex', 7, 'Sam', seats);

  it('both seats on: two players, as ever', () => {
    const c = build([true, true])!;
    expect(c.carId).toBe(CARS[0].id);
    expect(c.livery).toMatchObject({ driver: 'Alex' });
    expect(c.player2?.carId).toBe(CARS[2].id);
    expect(c.player2?.livery).toMatchObject({ driver: 'Sam' });
    expect('soloSeat' in c).toBe(false);
    // (and it is what the config is without the seats)
    expect({ ...c, opponentSeed: 0 }).toEqual({ ...buildRaceConfig(state(), TRACKS, CARS, 'Alex', 7, 'Sam'), opponentSeed: 0 });
  });

  it('only player 1 on: the one-player race of player 1', () => {
    const c = build([true, false])!;
    expect(c.carId).toBe(CARS[0].id);
    expect(c.livery).toMatchObject({ driver: 'Alex' });
    expect('player2' in c).toBe(false);
    expect('soloSeat' in c).toBe(false);
  });

  it('only player 2 on: a one-player race in player 2\'s car, livery and name, marked as theirs', () => {
    const c = build([false, true])!;
    expect(c.carId).toBe(CARS[2].id);
    expect(c.livery).toMatchObject({ primary: LIVERY_PRESETS[pink].livery!.primary, driver: 'Sam' });
    expect(c.soloSeat).toBe(1);
    expect('player2' in c).toBe(false);
    // a blank name is "Player 2" here too
    expect(buildRaceConfig(state(), TRACKS, CARS, 'Alex', 7, '  ', [false, true])!.livery?.driver).toBe('Player 2');
  });

  it('both off: there is no race to start', () => {
    expect(build([false, false])).toBeNull();
  });

  it('a lone player keeps the opponents the setup of two allowed, and the rest of the race', () => {
    const c = build([false, true], { opponents: 11, laps: 4 })!;
    expect(c.opponents).toBe(MAX_SPLIT_OPPONENTS);
    expect(c).toMatchObject({ mode: 'race', trackId: 'a', laps: 4 });
    const fr = buildRaceConfig({ ...defaultSetup('freeRoam', TRACKS, CARS, { players: 2 }), car2Index: 1 }, TRACKS, CARS, 'Alex', 7, 'Sam', [false, true])!;
    expect(fr).toMatchObject({ mode: 'freeRoam', carId: CARS[1].id, soloSeat: 1, opponents: 0 });
  });

  it('the seats mean nothing in a setup for one', () => {
    const one = defaultSetup('race', TRACKS, CARS);
    for (const seats of [[false, false], [false, true], [true, false]] as const) {
      const c = buildRaceConfig(one, TRACKS, CARS, 'Alex', 7, 'Sam', seats)!;
      expect(c.carId).toBe(CARS[one.carIndex].id);
      expect(c.livery).toMatchObject({ driver: 'Alex' });
      expect('player2' in c).toBe(false);
      expect('soloSeat' in c).toBe(false);
    }
    expect(buildRaceConfig({ ...defaultSetup('timeTrial', TRACKS, CARS), players: 2 }, TRACKS, CARS, 'Alex', 7, 'Sam', [false, false])).not.toBeNull();
  });
});

describe('the players step', () => {
  const names: [string, string] = ['Alex', 'Sam'];
  const left = (whole = false): SeatDevice => ({ kind: 'keyboard', half: 'left', whole });
  const right = (whole = false): SeatDevice => ({ kind: 'keyboard', half: 'right', whole });
  const pad = (name = 'Logitech Gamepad F310', over: Partial<Extract<SeatDevice, { kind: 'pad' }>> = {}): SeatDevice => ({ kind: 'pad', name, present: true, ...over });
  const off: SeatDevice = { kind: 'off' };
  const seats = (a: SeatDevice, b: SeatDevice, pads = 0): PlayersInfo => info({ seats: [a, b], devices: [null, null], pads, joined: a.kind !== 'off' && b.kind !== 'off' });

  it('names what a seat is on, as the list of devices has it', () => {
    expect(seatDeviceLabel(left())).toBe('Keyboard, left side');
    expect(seatDeviceLabel(right(true))).toBe('Keyboard, right side');
    expect(seatDeviceLabel(pad('Xbox Wireless Controller'))).toBe('Xbox Wireless Controller');
    expect(seatDeviceLabel(off)).toBe('Off');
  });

  it('knows which seats race', () => {
    expect(seatsOn(seats(left(), right()))).toEqual([true, true]);
    expect(seatsOn(seats(off, pad()))).toEqual([false, true]);
    expect(seatsOn(seats(left(true), off))).toEqual([true, false]);
    expect(seatsOn(seats(off, off))).toEqual([false, false]);
    // (an unplugged controller is still the seat's)
    expect(seatsOn(seats(pad('X', { present: false }), off))).toEqual([true, false]);
  });

  it('both on the keyboard: a side each, both race, and the keys are worth checking together', () => {
    const v = playersView(seats(left(), right()), names);
    expect(v.seats.map((s) => s.title)).toEqual(['Player 1', 'Player 2']);
    expect(v.seats.map((s) => s.name)).toEqual(['Alex', 'Sam']);
    expect(v.seats.map((s) => s.kind)).toEqual(['keyboard', 'keyboard']);
    expect(v.seats.map((s) => s.device)).toEqual(['Keyboard, left side', 'Keyboard, right side']);
    expect(v.seats.map((s) => s.halves)).toEqual([['left'], ['right']]);
    expect(v.seats[0].note).toBe("The left side of the keyboard. The right side is Sam's.");
    expect(v.seats[1].note).toBe("The right side of the keyboard. The left side is Alex's.");
    expect(v.seats[0].color).not.toBe(v.seats[1].color);
    expect(v).toMatchObject({ racing: 2, solo: null, canContinue: true, canSwap: true });
    expect(v.status).toBe('Alex and Sam race on a split screen.');
    expect(v.keyboardNote).toBe(KEYBOARD_SHARE_NOTE);
    expect(v.keyboardNote).toMatch(/cannot read every combination/);
    expect(v.keyboardNote).toMatch(/Check the keys together/);
    expect(v.keyboardNote).toMatch(/use a controller/);
    expect(v.pads).toBe('No controller connected');
    expect(v.padHint).toBe('Plug one in and press A on it to take a seat.');
  });

  it('a controller and the keyboard: the keyboard player has both sides, and nothing needs checking', () => {
    const v = playersView(seats(left(true), pad('Logitech Gamepad F310', { index: 0 }), 1), names);
    expect(v.seats[0].halves).toEqual(['left', 'right']);
    expect(v.seats[0].note).toMatch(/whole keyboard/);
    expect(v.seats[1]).toMatchObject({ kind: 'pad', device: 'Logitech Gamepad F310', halves: [], padIndex: 0, missing: false });
    expect(v.seats[1].note).toBe('Press any button on it to see that it is yours.');
    expect(v.keyboardNote).toBeNull();
    expect(v).toMatchObject({ racing: 2, canContinue: true, canSwap: true });
    expect(v.pads).toBe('1 controller connected');
    expect(v.padHint).toBe('It is in use.');
    // (the game may not say where the controller is in the browser's list: then nothing promises a light)
    const blind = playersView(seats(left(true), pad(), 1), names).seats[1];
    expect(blind.padIndex).toBeNull();
    expect(blind.note).toBe('Connected');
  });

  it('says how a controller takes a seat, by how many there are and how many are free', () => {
    expect(playersView(seats(left(), right(), 1), names)).toMatchObject({ pads: '1 controller connected', padHint: 'Press A on it to take a seat.' });
    expect(playersView(seats(left(), right(), 2), names)).toMatchObject({ pads: '2 controllers connected', padHint: 'Press A on one nobody holds to take a seat.' });
    expect(playersView(seats(pad('A'), right(true), 2), names).padHint).toBe('Press A on one nobody holds to take a seat.');
    expect(playersView(seats(pad('A'), pad('B'), 2), names).padHint).toBe('All are in use.');
    // (every hint that names the button has it as a word of its own, for the screen to draw)
    for (const n of [0, 1, 2]) expect(playersView(seats(left(), right(), n), names).padHint.split(' A ').length).toBe(2);
  });

  it('one seat off: the other races alone, and is said to', () => {
    const p1 = playersView(seats(left(true), off), names);
    expect(p1).toMatchObject({ racing: 1, solo: 0, canContinue: true, canSwap: false, keyboardNote: null });
    expect(p1.status).toBe('Alex races alone, on the whole screen. Sam is not racing.');
    expect(p1.seats[1]).toMatchObject({ kind: 'off', device: 'Off', note: 'Not racing', halves: [] });
    const p2 = playersView(seats(off, right(true)), names);
    expect(p2).toMatchObject({ racing: 1, solo: 1, canContinue: true, canSwap: false });
    expect(p2.status).toBe('Sam races alone, on the whole screen. Alex is not racing.');
    // free roam has no race in it
    const roam = playersView(seats(off, right(true)), names, true);
    expect(roam.status).toBe('Sam drives alone, on the whole screen. Alex is not driving.');
    expect(roam.seats[0].note).toBe('Not driving');
    expect(playersView(seats(left(), right()), names, true).status).toBe('Alex and Sam drive on a split screen.');
  });

  it('both off: nobody races, the step cannot be left forward, and it says why', () => {
    const v = playersView(seats(off, off), names);
    expect(v).toMatchObject({ racing: 0, solo: null, canContinue: false, canSwap: false });
    expect(v.status).toMatch(/At least one player needs a device/);
    expect(v.seats.map((s) => s.kind)).toEqual(['off', 'off']);
  });

  it('a controller that came out holds the step until it is back or the seat takes something else', () => {
    const v = playersView(seats(left(true), pad('Logitech Gamepad F310', { present: false, index: 0 }), 0), names);
    expect(v.seats[1]).toMatchObject({ missing: true, padIndex: null });
    expect(v.seats[1].note).toMatch(/Unplugged/);
    expect(v.canContinue).toBe(false);
    expect(v.status).toBe("Sam's controller is unplugged: plug it in, or choose something else.");
    // (it is not counted as a controller in use)
    expect(v.padHint).toBe('Plug one in and press A on it to take a seat.');
  });

  it('says whose a half of the keyboard is: the one who chose it, or the one alone on the keyboard', () => {
    const two = seats(right(), left());
    expect(keyboardHolder(two, 'left')).toBe(1);
    expect(keyboardHolder(two, 'right')).toBe(0);
    const lone = seats(pad(), right(true), 1);
    expect(keyboardHolder(lone, 'left')).toBe(1);
    expect(keyboardHolder(lone, 'right')).toBe(1);
    expect(keyboardHolder(seats(pad('A'), pad('B'), 2), 'left')).toBeNull();
    expect(keyboardHolder(seats(off, off), 'right')).toBeNull();
  });
});

describe('the head to head', () => {
  const duel = (over: Partial<SplitDuel> = {}): SplitDuel => ({
    names: ['Alex', 'Sam'],
    winner: 0,
    gap: '+3.241',
    positions: [3, 5],
    lapTimes: [[93.1, 92.4, 92.9], [94.2, 93.8, 93.5]],
    bestLap: [92.4, 93.5],
    personalBest: [true, false],
    carIds: ['vanta-gt', 'kestrel-r'],
    ...over,
  });

  it('reads the gap as seconds or laps', () => {
    expect(parseDuelGap('+3.241')).toEqual({ kind: 'time', seconds: 3.241 });
    expect(parseDuelGap('3.241')).toEqual({ kind: 'time', seconds: 3.241 });
    expect(parseDuelGap('+1 LAP')).toEqual({ kind: 'laps', laps: 1 });
    expect(parseDuelGap('+2 LAPS')).toEqual({ kind: 'laps', laps: 2 });
    expect(parseDuelGap('+1L')).toEqual({ kind: 'laps', laps: 1 });
    expect(parseDuelGap('')).toEqual({ kind: 'none' });
    expect(parseDuelGap('DNF')).toEqual({ kind: 'none' });
  });

  it('says who won and by how much', () => {
    expect(duelTitle(duel())).toBe('Alex wins');
    expect(duelTitle(duel({ winner: 1 }))).toBe('Sam wins');
    expect(duelMargin(duel())).toBe('by 3.241 s');
    expect(duelMargin(duel({ gap: '+1 LAP' }))).toBe('by 1 lap');
    expect(duelMargin(duel({ gap: '+3 LAPS' }))).toBe('by 3 laps');
    expect(duelMargin(duel({ gap: '' }))).toBe('');
    expect(duelSummary(duel())).toBe('Alex beat Sam by 3.241 s');
    expect(duelSummary(duel({ winner: 1, gap: '+0.050' }))).toBe('Sam beat Alex by 0.050 s');
    expect(duelSummary(duel({ gap: '+1 LAP' }))).toBe('Alex beat Sam by 1 lap');
  });

  it('a player who did not finish is said so, and a tie or no finisher has no winner', () => {
    expect(duelSummary(duel({ gap: '' }))).toBe('Sam did not finish');
    expect(duelSummary(duel({ winner: 1, gap: '' }))).toBe('Alex did not finish');
    expect(duelTitle(duel({ winner: null, gap: '+0.000' }))).toBe('Dead heat');
    expect(duelSummary(duel({ winner: null, gap: '+0.000' }))).toBe('Dead heat');
    expect(duelTitle(duel({ winner: null, gap: '' }))).toBe('No winner');
    expect(duelSummary(duel({ winner: null, gap: '' }))).toBe('Neither player finished');
  });

  it('lists the laps of a player, the best one tagged and the rest as the gap to it', () => {
    const { rows, hidden } = lapRows([93.1, 92.4, 92.9], false, 8);
    expect(hidden).toBe(0);
    expect(rows.map((r) => r.lap)).toEqual([1, 2, 3]);
    expect(rows.map((r) => r.best)).toEqual([false, true, false]);
    expect(rows.map((r) => r.tag)).toEqual(['+0.700', 'BEST', '+0.500']);
    expect(lapRows([93.1, 92.4], true, 8).rows[1].tag).toBe('PB');
    expect(lapRows([], true, 8)).toEqual({ rows: [], hidden: 0 });
  });

  it('shows the last laps when there are too many, and counts the ones it left out', () => {
    const times = Array.from({ length: 12 }, (_, i) => 100 - i * 0.1);
    const { rows, hidden } = lapRows(times, false, 8);
    expect(hidden).toBe(4);
    expect(rows.length).toBe(8);
    expect(rows[0].lap).toBe(5);
    expect(rows[rows.length - 1].lap).toBe(12);
    expect(rows[rows.length - 1].best).toBe(true);
  });
});

describe('the pause menu of two players', () => {
  const names: [string, string] = ['Alex', 'Sam'];

  it('says whose pad the menu follows', () => {
    expect(pauseOwnerLine(info(), names)).toBeNull();
    expect(pauseOwnerLine(info({ owner: 0 }), names)).toBe('Paused by Alex');
    expect(pauseOwnerLine(info({ owner: 1 }), names)).toBe('Paused by Sam');
  });

  it('says whose controller came out', () => {
    expect(missingPadLine(info(), names)).toBeNull();
    expect(missingPadLine(info({ missing: 1 }), names)).toBe("Sam's controller was disconnected. Plug it in and press A.");
    expect(missingPadLine(info({ missing: 0 }), ['James', 'Ana'])).toBe("James' controller was disconnected. Plug it in and press A.");
  });

  it('writes a name as a possessive', () => {
    expect(possessive('Sam')).toBe("Sam's");
    expect(possessive('Chris')).toBe("Chris'");
  });
});

describe('the split-screen settings', () => {
  // (the names are in the Gameplay tab, the layout of the screen in HUD & Camera)
  const gameplay = SETTINGS_TABS.find((t) => t.id === 'gameplay')!;
  const view = SETTINGS_TABS.find((t) => t.id === 'view')!;
  const row = (id: string) => [...gameplay.rows, ...view.rows].find((r) => r.id === id)!;

  it('has a row for the second driver\'s name, right after the first\'s, and for the layout', () => {
    const ids = gameplay.rows.map((r) => r.id);
    expect(ids.indexOf('player2Name')).toBe(ids.indexOf('playerName') + 1);
    expect(view.rows.map((r) => r.id)).toContain('splitLayout');
    const name = row('player2Name');
    expect(name.kind).toBe('text');
    if (name.kind === 'text') {
      expect(name.maxLength).toBe(16);
      const s = structuredClone(DEFAULT_SETTINGS);
      expect(name.get(s)).toBe('Player 2');
      name.set(s, 'Sam');
      expect(s.player2Name).toBe('Sam');
    }
  });

  it('puts the two names first, where they are easy to find, as long as a name can be', () => {
    expect(gameplay.rows.slice(0, 2).map((r) => [r.id, r.label])).toEqual([['playerName', 'Player 1 name'], ['player2Name', 'Player 2 name']]);
    for (const r of gameplay.rows.slice(0, 2)) if (r.kind === 'text') expect(r.maxLength).toBe(NAME_MAX);
  });

  it('offers the two layouts, top and bottom first, and writes the choice', () => {
    const layout = row('splitLayout');
    expect(layout.kind).toBe('select');
    if (layout.kind !== 'select') return;
    expect(layout.options.map((o) => o.value)).toEqual(['rows', 'columns']);
    expect(layout.options.map((o) => o.label)).toEqual(['Top and bottom', 'Side by side']);
    const s = structuredClone(DEFAULT_SETTINGS);
    expect(layout.get(s)).toBe('rows');
    layout.set(s, 'columns');
    expect(s.split.layout).toBe('columns');
  });

  it('each tab resets its own: the name with Gameplay, the layout with HUD & Camera', () => {
    const s = structuredClone(DEFAULT_SETTINGS);
    s.player2Name = 'Sam';
    s.split.layout = 'columns';
    gameplay.reset(s);
    expect(s.player2Name).toBe(DEFAULT_SETTINGS.player2Name);
    expect(s.split.layout).toBe('columns');
    view.reset(s);
    expect(s.split).toEqual(DEFAULT_SETTINGS.split);
    expect(s).toEqual(DEFAULT_SETTINGS);
  });
});
