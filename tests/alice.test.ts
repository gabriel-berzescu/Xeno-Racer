/**
 * The looking-glass (ARCHITECTURE.md, "The looking-glass"): who has been through it, what is turned over for them (steering, sound,
 * mirrors, damage) and what is not (the car on the track), the even number of laps, and the name of somebody who went home the wrong way
 * round.
 */
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { fitLaps, glassCrossing, glassPlane, handed, isMirrored, lapStep, pastGlass, throughGlass } from '../src/core/alice';
import type { ControlSettings, RaceConfig, TrackFrame, TrackInfo, TrackRuntime, VehicleState } from '../src/core/contracts';
import { turnOverEvent, type HitEvent } from '../src/core/damage';
import { mechanicalEffects, MechState, neutralEffects, turnOverEffects, type MechEffects } from '../src/core/mechanical';
import { DEFAULT_SETTINGS } from '../src/core/settings';
import { makeListener, makeSpatialOut, placeSplit, makeSplitPlace, transplant } from '../src/audio/spatial';
import { CARS } from '../src/cars';
import { CALENDAR, championshipDef, createChampionship, lapsFor } from '../src/game/championship';
import { MechLink } from '../src/game/mechsync';
import { REPLAY_STRIDE, ReplayPlayer, ReplayRecorder } from '../src/game/replay';
import { RaceSession, type Entrant } from '../src/game/session';
import { createFlatTrack, PhysicsWorld, SteeringFilter } from '../src/physics';
import { glassLive, glassRate, glassWindow, makeWindow } from '../src/render/aliceView';
import { makeQuad, mirroredPose, quadFromMatrix } from '../src/render/mirrorMath';
import { loadTrackRuntime, TRACKS } from '../src/track';
import { applyTrackDefaults, buildRaceConfig, defaultSetup, LAPS_MAX, setupLaps } from '../src/ui/model';

const plain = loadTrackRuntime('aurelia');
const L = plain.length;
const GLASS = { before: 280, radius: 45, centre: 30 };
/** Aurelia with a glass on it. */
const track: TrackRuntime = Object.create(plain, { info: { value: { ...plain.info, alice: GLASS } } }) as TrackRuntime;
const glass = glassPlane(plain, GLASS);
const frame: TrackFrame = { position: new Vector3(), tangent: new Vector3(), normal: new Vector3(), left: new Vector3(), widthLeft: 0, widthRight: 0, wallLeft: 0, wallRight: 0, curvature: 0, bank: 0 };

function place(st: VehicleState, dist: number, speed = 50): void {
  const s = ((dist % L) + L) % L;
  plain.pointAt(s, 0, st.position);
  plain.frameAt(s, frame);
  st.velocity.copy(frame.tangent).multiplyScalar(speed);
  st.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), frame.tangent);
}

function race(n: number, laps: number, on: TrackRuntime = track) {
  const entrants: Entrant[] = [];
  for (let i = 0; i < n; i++) entrants.push({ id: i, name: `car${i}`, color: '#fff', carId: 'vanta-gt', isPlayer: i === 0, state: { id: i, position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion() } as unknown as VehicleState });
  const dist = entrants.map((_, i) => -10 - 8 * i);
  entrants.forEach((e, i) => place(e.state, dist[i]));
  const cfg: RaceConfig = { mode: 'race', trackId: 'aurelia', carId: 'vanta-gt', laps, opponents: n - 1, difficulty: 'pro', environment: { timeOfDay: 'noon', weather: 'clear' }, startPosition: 'pole' };
  const session = new RaceSession(on, cfg, entrants, null, 0);
  session.startCountdown(0, false);
  let t = 0;
  const go = (speeds: number[], metres: number): void => {
    const steps = Math.ceil((metres / Math.max(...speeds.map(Math.abs))) * 60);
    for (let k = 0; k < steps; k++) {
      t += 1 / 60;
      entrants.forEach((e, i) => place(e.state, (dist[i] += speeds[i] / 60), speeds[i]));
      session.update(1 / 60, t);
    }
  };
  return { session, go, dist };
}

describe('the glass on the track', () => {
  it('stands across the road, that far before the line, facing whoever comes', () => {
    expect(glass.s).toBeCloseTo(L - 280, 6);
    plain.frameAt(glass.s, frame);
    expect(glass.y - frame.position.y).toBeCloseTo(30, 6);
    expect(Math.hypot(glass.nx, glass.nz)).toBeCloseTo(1, 9);
    const before = plain.pointAt(glass.s - 20, 0, new Vector3());
    const after = plain.pointAt(glass.s + 20, 0, new Vector3());
    expect(pastGlass(glass, before.x, before.z)).toBeCloseTo(-20, 0);
    expect(pastGlass(glass, after.x, after.z)).toBeCloseTo(20, 0);
  });

  it('a step through it counts once, either way', () => {
    const at = (from: number, to: number, side = 0): number => {
      const p = (ds: number): [number, number] => [glass.x + ds * glass.nx + side * glass.nz, glass.z + ds * glass.nz - side * glass.nx];
      return glassCrossing(glass, ...p(from), ...p(to));
    };
    expect(at(-1, 1)).toBe(1);
    expect(at(-2, -1)).toBe(0);
    expect(at(1, 3)).toBe(0);
    expect(at(1, -1)).toBe(-1);
    expect(at(3, 1)).toBe(0);
    // at the height the test is made (the ground plane) it is as wide as its disc, and no wider: the plane goes on over the rest of the circuit
    expect([at(-1, 1, 40), at(-1, 1, 50), at(-1, 1, -50)]).toEqual([1, 0, 0]);
    // a car that was put somewhere else did not drive there
    expect([at(-200, 5), at(300, -10)]).toEqual([0, 0]);
    // however a car goes back and forth, what is counted is which side it is on
    let x = -40;
    let n = 0;
    for (const dx of [30, 15, -3, -4, 1, 2, 9, -20, 11, 40, -39.5, 0.2, -5, 5]) {
      n += at(x, x + dx);
      x += dx;
      expect(n).toBe(x >= 0 ? 1 : 0);
    }
  });

  it('a camera behind its car sees it through the glass only while the two are on different sides of it', () => {
    const p = (ds: number, up: number, side = 0): [number, number, number] => {
      plain.frameAt(glass.s + ds, frame);
      const v = frame.position.clone().addScaledVector(frame.left, side);
      return [v.x, v.y + up, v.z];
    };
    expect(throughGlass(glass, ...p(-8, 2), ...p(-2, 0.5))).toBe(false);
    expect(throughGlass(glass, ...p(-4, 2), ...p(2, 0.5))).toBe(true);
    expect(throughGlass(glass, ...p(2, 2), ...p(8, 0.5))).toBe(false);
    // looking back from in front of the car
    expect(throughGlass(glass, ...p(4, 2), ...p(-2, 0.5))).toBe(true);
    // past the edge of the disc there is no glass between them
    expect(throughGlass(glass, ...p(-4, 2, 60), ...p(4, 2, 60))).toBe(false);
  });
});

describe('who is the other way round', () => {
  it('odd laps are driven mirrored and an even race ends the right way round', () => {
    const { session, go } = race(2, 4);
    const p = session.progress[0];
    const hand = (): boolean => isMirrored(p.through);
    expect(p.through).toBe(0); // the grid is past the glass
    go([60, 55], 200);
    expect([p.crossings, p.through, hand()]).toEqual([1, 0, false]);
    go([60, 55], L - 480); // to ten metres before the glass
    expect(p.through).toBe(0);
    go([60, 55], 30);
    expect([p.crossings, p.through, hand()]).toEqual([1, 1, true]); // through it, still on lap 1
    go([60, 55], L);
    expect([p.through, hand()]).toEqual([2, false]);
    go([60, 55], 2 * L + 300);
    expect(p.finished).toBe(true);
    expect(p.through).toBe(4);
  });

  it('coming back out of it undoes it', () => {
    const { session, go } = race(1, 4);
    go([60], L - 250);
    expect(session.progress[0].through).toBe(1);
    go([-10], 60);
    expect(session.progress[0].through).toBe(0);
    go([20], 80);
    expect(session.progress[0].through).toBe(1);
  });

  it('nobody is, where there is no glass', () => {
    const { session, go } = race(1, 2, plain);
    go([60], 2.5 * L);
    expect(session.progress[0].through).toBe(0);
    expect(session.results(false).entries[0]).not.toHaveProperty('mirrored');
  });

  it('a driver classified a lap down goes home mirrored, and so does nobody else', () => {
    const { session, go } = race(3, 4);
    // the first finishes; the second is on its last lap; the third is a lap behind that
    go([60, 58, 42], 4 * L + 40);
    expect(session.progress[0].finished).toBe(true);
    session.closeRace();
    const e = session.results(false).entries;
    expect(e.map((x) => x.laps)).toEqual([4, 4, 3]);
    expect(e.map((x) => x.mirrored ?? false)).toEqual([false, false, true]);
  });

  it('a replay remembers which way round each car was', () => {
    const world = new PhysicsWorld(createFlatTrack());
    for (let i = 0; i < 2; i++) world.addVehicle(CARS[0]).placeOnGround(new Vector3(i * 4, 0, 0), new Quaternion(), 0);
    const rec = new ReplayRecorder(2, 0);
    for (let k = 0; k < 60; k++) rec.capture(k / 30, world.states, (i) => i === 1 && k >= 30);
    const play = new ReplayPlayer(rec, world.states);
    play.apply(0.5);
    expect(play.mirrored).toEqual([false, false]);
    play.apply(1.5);
    expect(play.mirrored).toEqual([false, true]);
    // between the last frame before the glass and the first one past it, a car turns over where it goes through
    world.states[1].position.copy(new Vector3(glass.x - glass.nx, glass.y, glass.z - glass.nz));
    const rec2 = new ReplayRecorder(2, 0);
    rec2.capture(0, world.states, () => false);
    world.states[1].position.set(glass.x + 3 * glass.nx, glass.y, glass.z + 3 * glass.nz);
    rec2.capture(1, world.states, (i) => i === 1);
    const over = new ReplayPlayer(rec2, world.states, glass);
    expect([0.1, 0.24, 0.26, 0.9].map((t) => (over.apply(t), over.mirrored[1]))).toEqual([false, false, true, true]);
    play.apply(0.2); // and back
    expect(play.mirrored).toEqual([false, false]);
    // (beside the two flags that were there)
    expect(rec.data[59 * 2 * REPLAY_STRIDE + REPLAY_STRIDE + 23] & 4).toBe(4);
    expect(play.states[1].revLimiter).toBe(world.states[1].revLimiter);
    expect(play.states[1].airborne).toBe(world.states[1].airborne);
  });
});

describe('an even number of laps', () => {
  const info = { alice: GLASS };
  it('where there is a glass, and any number where there is none', () => {
    expect([lapStep(info), lapStep({}), lapStep(undefined)]).toEqual([2, 1, 1]);
    expect([0, 1, 2, 3, 4, 7, 49, 50, 51].map((n) => fitLaps(info, n, 50))).toEqual([2, 2, 2, 4, 4, 8, 50, 50, 50]);
    expect([1, 2, 3, 50].map((n) => fitLaps({}, n, 50))).toEqual([1, 2, 3, 50]);
  });

  it('in the setup, whatever it remembers from another circuit', () => {
    const tracks: TrackInfo[] = [{ ...TRACKS[0].info, defaultLaps: 3, alice: GLASS }, { ...TRACKS[1].info, defaultLaps: 3 }];
    const s = defaultSetup('race', tracks, CARS, { trackIndex: 0, laps: 5 });
    expect(s.laps).toBe(6);
    s.laps = 3; // (set by hand, or left by the circuit before)
    expect(buildRaceConfig(s, tracks, CARS, 'Alex', 1).laps).toBe(4);
    applyTrackDefaults(s, tracks[0]);
    expect(s.laps).toBe(4);
    applyTrackDefaults(s, tracks[1]);
    expect(s.laps).toBe(3);
    expect(setupLaps(LAPS_MAX, tracks[0])).toBe(50);
    expect(buildRaceConfig({ ...s, mode: 'freeRoam' }, tracks, CARS, 'Alex', 1).laps).toBe(0);
  });

  it('in the championship, at every race length', () => {
    const info4 = { ...TRACKS[0].info, defaultLaps: 4, alice: GLASS };
    expect((['short', 'standard', 'long'] as const).map((l) => lapsFor(4, l, info4))).toEqual([2, 4, 8]);
    expect((['short', 'standard', 'long'] as const).map((l) => lapsFor(3, l, info4))).toEqual([2, 4, 6]);
    expect((['short', 'standard', 'long'] as const).map((l) => lapsFor(3, l))).toEqual([2, 3, 6]);
    const tracks = TRACKS.map((t) => (t.info.id === CALENDAR[0].trackId ? { ...t.info, defaultLaps: 5, alice: GLASS } : t.info));
    expect(Object.values(championshipDef(tracks).rounds[0].laps).every((n) => n % 2 === 0)).toBe(true);
    const season = createChampionship({ setup: { carId: CARS[0].id, difficulty: 'pro', opponents: 3, length: 'standard', startPosition: 'back', grid: 'standings' } as never, tracks, playerName: 'Alex', playerLivery: CARS[0].defaultLivery, car: CARS[0], seed: 1 });
    expect(season.calendar[0].laps).toBe(6);
  });
});

describe('what is turned over', () => {
  it('the stick: right in the picture is the other way on the track, and the filter that helps catch a slide still helps', () => {
    expect([handed(0.7, false), handed(0.7, true)]).toEqual([0.7, -0.7]);
    const def = CARS[0];
    const world = new PhysicsWorld(createFlatTrack());
    const car = world.addVehicle(def);
    const controls: ControlSettings = DEFAULT_SETTINGS.controls;
    /** The steering of a car sliding `slide` m/s to its left at 30 m/s, with the stick held at `stick` for a third of a second. */
    const hold = (stick: number, slide: number, mirrored: boolean): number => {
      car.placeOnGround(new Vector3(), new Quaternion(), 0);
      world.simulate(0.05);
      // (through the looking-glass the same slide is to the other side of the track)
      car.state.velocity.set(handed(slide, mirrored), 0, 30);
      car.state.forwardSpeed = 30;
      const f = new SteeringFilter();
      let out = 0;
      for (let i = 0; i < 20; i++) out = f.update(handed(stick, mirrored), 1 / 60, car.state, def, controls);
      return out;
    };
    for (const slide of [0, 8, -8]) {
      expect(hold(0.8, slide, true)).toBeCloseTo(-hold(0.8, slide, false), 9);
    }
    // (and the slide the stick is catching is given more lock than none)
    expect(Math.abs(hold(-0.8, 8, true))).toBeGreaterThan(Math.abs(hold(-0.8, 0, true)));
  });

  it('the ears: what is on the left of the camera is heard on the right, as far ahead and as far off', () => {
    const l = makeListener(); // at the origin, looking down -Z: +X is on its right
    const out = { x: 0, y: 0, z: 0 };
    transplant(l, l, 3, 1, -10, 0, out);
    expect(out).toEqual({ x: 3, y: 1, z: -10 });
    l.mirrored = true;
    transplant(l, l, 3, 1, -10, 0, out);
    expect(out.x).toBeCloseTo(-3, 12);
    expect(out.y).toBeCloseTo(1, 12);
    expect(out.z).toBeCloseTo(-10, 12);
    // turned and moved: the distance is kept, and doing it twice is doing nothing
    const s = Math.SQRT1_2;
    Object.assign(l, { px: 5, py: 2, pz: -7, fx: s, fy: 0, fz: s });
    transplant(l, l, 11, 3, 4, 0, out);
    expect(Math.hypot(out.x - 5, out.y - 2, out.z + 7)).toBeCloseTo(Math.hypot(6, 1, 11), 9);
    transplant(l, l, out.x, out.y, out.z, 0, out);
    expect(out.x).toBeCloseTo(11, 9);
    expect(out.z).toBeCloseTo(4, 9);
  });

  it('the ears of one of two humans, and not of the other', () => {
    const a = makeListener();
    const b = { ...makeListener(), px: 1000, mirrored: true };
    const sp = { ...makeSpatialOut(), x: 1004, y: 0, z: -20, distance: 20.4 };
    const heardByB = placeSplit(a, b, 1, false, sp, 1004, 0, -20, makeSplitPlace());
    expect([heardByB.x, heardByB.z]).toEqual([-4, -20]); // 4 m to b's right: on the left in the ears they share
    const heardByA = placeSplit(a, a, 0, false, { ...sp, x: 4 }, 4, 0, -20, makeSplitPlace());
    expect([heardByA.x, heardByA.z]).toEqual([4, -20]);
  });

  it('a hit on the track\'s left is on the right of a car that is the other way round', () => {
    const hit: HitEvent = { type: 'hit', kind: 'wall', strength: 8, p: [0.9, 0.5, 1.8], n: [-1, 0, 0], slide: [0.5, 0, 12] };
    const over = turnOverEvent(hit) as HitEvent;
    expect([over.p, over.n, over.slide]).toEqual([[-0.9, 0.5, 1.8], [1, 0, 0], [-0.5, 0, 12]]);
    expect(hit.p[0]).toBe(0.9); // (a copy: the observer keeps the arrays it made)
    expect(turnOverEvent(over)).toEqual(hit);
  });

  it('what is bent on the car\'s left is told to the physics on the track\'s right, when the car turns over', () => {
    const m = new MechState();
    m.wheel[0] = 0.8; // front left
    m.version++;
    const e = mechanicalEffects(m);
    const over = turnOverEffects(mechanicalEffects(m));
    expect(over.toe).toEqual([0, -e.toe[0], 0, 0]);
    expect(over.camber).toEqual([0, e.camber[0], 0, 0]);
    expect(over.camberGrip).toEqual([1, e.camberGrip[0], 1, 1]);
    expect(over.camberThrust).toEqual([0, -e.camberThrust[0], 0, 0]);
    expect([over.aeroFront, over.aeroRear, over.power]).toEqual([e.aeroFront, e.aeroRear, e.power]);
    expect(turnOverEffects(neutralEffects())).toEqual(neutralEffects());

    const told: (MechEffects | null)[] = [];
    const link = new MechLink([{ setDamage: (x) => told.push(x && structuredClone(x)) }]);
    expect(link.update(m, true, false)).toBe(true);
    expect(link.update(m, true, false)).toBe(false);
    expect(link.update(m, true, true)).toBe(true);
    expect(link.update(m, true, true)).toBe(false);
    expect(told.map((x) => x?.toe[0])).toEqual([e.toe[0], 0]);
    expect(told[1]?.toe[1]).toBe(-e.toe[0]);
    // a sound car has nothing to tell
    const sound = new MechLink([{ setDamage: () => told.push(null) }]);
    sound.update(new MechState(), true, false);
    const n = told.length;
    expect(sound.update(new MechState(), true, true)).toBe(false);
    expect(told.length).toBe(n);
  });

  it('the door mirror of a mirrored car is still a mirror: a right-handed glass facing its driver', () => {
    const pose = new Matrix4().compose(new Vector3(0.9, 1.1, 0.6), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI - 0.4), new Vector3(1, 1, 1));
    for (const hand of [1, -1]) {
      const m = new Matrix4().makeScale(hand, 1, 1).multiply(pose);
      const q = quadFromMatrix(m, 0.1, 0.06, makeQuad());
      expect(mirroredPose(m)).toBe(hand < 0);
      expect(new Vector3().crossVectors(q.right, q.up).dot(q.normal)).toBeCloseTo(1, 9);
      expect(q.center.x).toBeCloseTo(0.9 * hand, 9);
      expect(q.normal.z).toBeLessThan(0);
    }
  });
});

describe('what of the glass is drawn', () => {
  const c = new Vector3(0, 30, 0);
  const right = new Vector3(1, 0, 0);
  const up = new Vector3(0, 1, 0);
  const cam = (z: number, yaw = 0): Matrix4 => {
    const k = new PerspectiveCamera(60, 16 / 9, 0.2, 4000);
    k.position.set(2, 2, z);
    k.rotation.y = yaw;
    k.updateMatrixWorld(true);
    return new Matrix4().multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse);
  };
  it('all of it from afar, on a small part of the picture; close by, no more of it than the picture holds', () => {
    const w = makeWindow();
    expect(glassWindow(cam(600), c, right, up, 45, -36, 0.1, w)).toBe(true);
    expect([w.a0, w.a1, w.b0, w.b1]).toEqual([-45, 45, -36, 45]);
    expect(w.sw).toBeLessThan(0.1);
    expect(glassWindow(cam(20), c, right, up, 45, -36, 0.1, w)).toBe(true);
    const half = Math.tan(Math.PI / 6) * 20;
    expect(w.a1 - w.a0).toBeCloseTo(2 * half * (16 / 9) * 1.1, 6);
    expect(w.b1).toBeCloseTo(2 - 30 + half * 1.1, 6);
    expect(w.sw).toBeCloseTo(1.1, 6);
  });
  it('nothing of it behind the camera or out of the picture', () => {
    const w = makeWindow();
    expect(glassWindow(cam(-20), c, right, up, 45, -36, 0.1, w)).toBe(false);
    expect(glassWindow(cam(300, 1.4), c, right, up, 45, -36, 0.1, w)).toBe(false);
    // turned half away beside it, only the part that is in front of the eye
    expect(glassWindow(cam(10, 1.0), c, right, up, 45, -36, 0.1, w)).toBe(true);
    expect(w.a0).toBe(-45);
    expect(w.a1).toBeLessThan(10);
  });
  it('every frame for whoever is about to go through, seldom from afar, never from beside the road', () => {
    expect(glassLive(100, 2)).toBe(1);
    expect(glassLive(-100, 2)).toBe(1); // (it is a mirror on both faces)
    expect(glassLive(1200, 0)).toBe(0);
    expect(glassLive(20, 200)).toBe(0);
    expect(glassRate(100, 3, 45)).toBe(1);
    expect(glassRate(100, 100, 45)).toBe(2);
    expect(glassRate(800, 0, 45)).toBe(3);
    expect(glassRate(100, 3, 45, true)).toBe(2);
  });
});
