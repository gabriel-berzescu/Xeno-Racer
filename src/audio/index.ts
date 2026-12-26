/**
 * Xeno-Racer audio — public entry point.
 *
 *   createAudioSystem(volumes): AudioSystem          (see core/systems.ts)
 *
 * Web Audio graph:  per-source -> buses (engine, effects, music, race music, ui) -> master -> gentle
 * compressor -> soft limiter -> destination.  Engines / tires / wind / impacts are synthesised in an
 * AudioWorklet (engine.worklet.ts); UI sounds and music use native nodes.
 *
 * Weather: setWeather(rain, wetness) drives (a) the rain / storm ambience, a stereo worklet voice that exists
 * only while it rains (weather.ts, dsp/weather-voice.ts: bed, drops, cabin drumming, thunder) and (b) every
 * car's wet-road sound (hiss, spray, splashes, slush; dsp/wet-road.ts) through the control vector.
 *
 * Split screen: setSplit(true) gives each seat its own listener (setListener(camera, velocity, seat)). WebAudio still has one, seat 0's,
 * so a sound is worked out against the listener that hears it (a human's car: its own human's; an opponent: the nearer human's) and
 * moved into seat 0's frame (spatial.ts, placeSplit). Both humans' cars are full "player" voices, turned down by SPLIT_PLAYER_TRIM so
 * that two are not twice as loud as one, and set a little left and right of the middle so that each can hear which is theirs.
 *
 * Wiper: setWiper(audio, feed) takes the renderer's view of the cockpit wiper (XenoRenderSystem.wiper: is the blade drawn, the
 * windscreen pass's clock, the blade's schedule) once per frame and plays the motor, the rubber's swish and the thunks at the
 * ends of each sweep on the blade's own schedule, sample-accurately, from a worklet voice that exists only while the blade is on
 * screen (wiper.ts, wiper-model.ts, dsp/wiper-voice.ts).
 *
 * Music, of two kinds. The menu theme (music.ts, setMusic) plays on the menus. The race music (album-player.ts, setDriving) is the
 * album that plays, shuffled, while someone drives: rendered in a worker, played by a worklet, on a stage of its own on the master
 * graph (raceMusicBus) with its own slider. Which of the two is heard is decided in applyMusic: the album while someone drives and
 * the Race music slider is above 0, otherwise the menu theme if the menus want it. They cross-fade and never overlap at full level.
 * There is a third source, and it is the album again: a song chosen in the Paddock (playSong). The same player plays it, in the album's
 * order instead of the shuffle's, and the menu theme steps aside for it as it does for a race. It is the menus' music: it ends with
 * them (setMusic(false), as a session starts loading), when it is stopped, and when the Race music slider reaches 0.
 */
import type * as THREE from 'three';
import type { AudioSettings, EngineSoundProfile, JukeboxInfo, NowPlaying, Seat, UiSound } from '../core/contracts';
import type { AudioSystem, CarSound, CreateAudioSystem } from '../core/systems';
import workletUrl from './engine.worklet.ts?worker&url';
import { AlbumPlayer, type AlbumPlayerOptions } from './album-player';
import { CarSoundImpl, type CarHost } from './carsound';
import { type MasterGraph, buildMasterGraph } from './graph';
import { MenuMusic } from './music';
import { type ListenerState, type Lod, assignLod, listenerFromMatrix, makeListener } from './spatial';
import { UiSynth } from './ui-sounds';
import { type StrikeInfo, WeatherSystem, createWeatherNode } from './weather';
import { sanitizeWeather, type ThunderEvent } from './weather-model';
import { WiperSystem, createWiperNode } from './wiper';
import { WIPER_DISPLAY_LATENCY_S, type WiperFeed } from './wiper-model';

export { CarSoundImpl, createCarNodes, setPannerPosition } from './carsound';
export type { CarHost, CarNodes } from './carsound';
export { buildMasterGraph, volumeCurve } from './graph';
export type { MasterGraph } from './graph';
export { MenuMusic, MUSIC_INFO } from './music';
export { AlbumPlayer } from './album-player';
export type { AlbumPlayerOptions } from './album-player';
export { ShuffleBag } from './album-shuffle';
export { UiSynth, UI_SOUND_LIST } from './ui-sounds';
export { WeatherSystem, createWeatherNode, WEATHER_FADE_OUT_S } from './weather';
export type { StrikeInfo, WeatherNode, WeatherNodeLike } from './weather';
export { WiperSystem, createWiperNode, WIPER_NODE_KEEP_S } from './wiper';
export type { WiperHost, WiperLogEntry, WiperNode, WiperNodeLike } from './wiper';
export { WiperPlanner, WIPER_LOOKAHEAD_S, WIPER_STALE_S, WIPER_THUNK_VARIANTS, makeSweepCommand } from './wiper-model';
export type { SweepCommand, WiperFeed } from './wiper-model';
export { calibratedExhaustGain } from './dsp/engine-voice';
export { SPLIT_PLAYER_TRIM, SPLIT_SEPARATION_DEG } from './spatial';

/** URL of the bundled worklet module (differs between `vite dev` and `vite build`). */
export const AUDIO_WORKLET_URL: string = workletUrl;

/** Load the worklet processors into a context (live or offline). */
export function loadAudioWorklet(ctx: BaseAudioContext): Promise<void> {
  return ctx.audioWorklet.addModule(workletUrl);
}

interface SystemOptions {
  /** Use this context instead of creating a real-time one (offline rendering / tests). */
  ctx?: BaseAudioContext;
  /** The race music's worker, worklet and storage (tests stand in for them). */
  album?: AlbumPlayerOptions;
}

type Win = Window & { webkitAudioContext?: typeof AudioContext };

const GESTURE_EVENTS = ['pointerdown', 'mousedown', 'keydown', 'touchend', 'click'] as const;

class AudioSystemImpl implements AudioSystem, CarHost {
  readonly ctx: BaseAudioContext;
  readonly graph: MasterGraph;
  readonly listener: ListenerState = makeListener();
  /** Split screen: seat 1's listener (only heard through while split is on and its camera has been given: see secondListener). */
  private readonly listener1: ListenerState = makeListener();
  private split = false;
  private listener1Set = false;
  workletReady = false;
  paused = false;
  /** Water on the track 0..1 (setWeather): every car's wet-road sound follows it. */
  wetness = 0;
  /** Rain / storm ambience; the worklet node only exists while it rains. */
  readonly weather: WeatherSystem;
  /** The cockpit wiper; its worklet node only exists while the blade is on screen. */
  readonly wiper: WiperSystem;
  /** Resolves when the worklet module is loaded (cars create their voices then). */
  readonly ready: Promise<void>;

  private ui_: UiSynth;
  private music: MenuMusic | null = null;
  /** The menus want their theme (setMusic). Whether it plays also depends on the race music: see applyMusic. */
  private musicWanted = false;
  /** What applyMusic last did: the menu theme is on / the album is on. */
  private menuApplied = false;
  private albumApplied = false;
  /** Someone is driving (setDriving): the album plays, if the Race music slider is above 0. */
  private driving = false;
  private vols: AudioSettings;
  /** The race music; made the first time it is wanted. */
  private album: AlbumPlayer | null = null;
  private albumCb: ((np: NowPlaying | null) => void) | null = null;
  /** The song chosen in the Paddock, or the one the album has gone on to from it; null when none is. */
  private song: string | null = null;
  private jukeboxCb: ((j: JukeboxInfo) => void) | null = null;
  private readonly albumOptions: AlbumPlayerOptions | undefined;
  private cars = new Set<CarSoundImpl>();
  /** The player's car (for the cabin / speed the rain ambience follows). */
  private player: CarSoundImpl | null = null;
  /** Split screen: the two humans' cars by seat (the rain ambience follows both). */
  private readonly seatCars: [CarSoundImpl | null, CarSoundImpl | null] = [null, null];
  private seed = 1;
  private owned: boolean;
  private lastResumeTry = -10;
  private resumePending: Promise<void> | null = null;
  private uiQueue: { s: UiSound; at: number }[] = [];
  private gestureHandler: (() => void) | null = null;
  private clock = 0;
  private lodDist: number[] = [];
  private lodOut: Lod[] = [];
  private lodOrder: number[] = [];
  private aiList: CarSoundImpl[] = [];
  private disposed = false;
  private musicStopTimer: ReturnType<typeof setTimeout> | null = null;
  // watchdog: no update() for a while (hidden tab, debugger) -> mute the cars instead of droning forever
  private lastUpdateAt = 0;
  private stale = false;
  private watchdog: ReturnType<typeof setInterval> | null = null;

  constructor(v: AudioSettings, opts: SystemOptions = {}) {
    this.vols = v;
    this.albumOptions = opts.album;
    this.owned = !opts.ctx;
    if (opts.ctx) this.ctx = opts.ctx;
    else {
      const Ctor = window.AudioContext ?? (window as Win).webkitAudioContext;
      this.ctx = new Ctor!({ latencyHint: 'interactive' });
    }
    this.graph = buildMasterGraph(this.ctx, v);
    this.ui_ = new UiSynth(this.ctx, this.graph.uiBus);
    // a live session gets a fresh seed (different thunder timing and rain texture every race); offline / test
    // contexts stay deterministic
    this.weather = new WeatherSystem(
      {
        ready: () => this.workletReady,
        makeNode: (seed) => createWeatherNode(this.ctx, this.graph, { seed }),
      },
      this.owned ? 1 + Math.floor(Math.random() * 0x3fffffff) : 1,
    );
    this.wiper = new WiperSystem(
      {
        ready: () => this.workletReady,
        running: () => this.ctx.state === 'running',
        muted: () => this.paused || this.stale,
        rain: () => this.weather.rain,
        now: () => this.ctx.currentTime,
        lead: () => this.wiperLead(),
        makeNode: (seed) => createWiperNode(this.ctx, this.graph, { seed }),
      },
      this.ctx.sampleRate,
      this.owned ? 1 + Math.floor(Math.random() * 0x3fffffff) : 1,
    );
    this.ready = this.ctx.audioWorklet
      .addModule(workletUrl)
      .then(() => {
        this.workletReady = true;
      })
      .catch((e: unknown) => {
        console.warn('[audio] worklet failed to load; engines will be silent:', e);
      });
    if (this.owned) {
      this.ctx.addEventListener('statechange', () => this.onState());
      this.installGestureHooks();
      this.lastUpdateAt = performance.now();
      this.watchdog = setInterval(() => this.checkStale(), 250);
    }
  }

  get unlocked(): boolean {
    return this.ctx.state === 'running';
  }

  get secondListener(): ListenerState | null {
    return this.split && this.listener1Set ? this.listener1 : null;
  }

  nextSeed(): number {
    return this.seed++;
  }

  // ── unlock ─────────────────────────────────────────────────────────────────

  private installGestureHooks(): void {
    // Real user gestures unlock audio even if the game only calls unlock() from gamepad polling.
    const h = (): void => {
      void this.unlock();
    };
    this.gestureHandler = h;
    for (const ev of GESTURE_EVENTS) window.addEventListener(ev, h, { capture: true, passive: true });
  }

  private removeGestureHooks(): void {
    const h = this.gestureHandler;
    if (!h) return;
    for (const ev of GESTURE_EVENTS) window.removeEventListener(ev, h, { capture: true });
    this.gestureHandler = null;
  }

  private onState(): void {
    if (this.ctx.state === 'running') {
      this.removeGestureHooks();
      // play the UI sound(s) that triggered the unlock, if they are fresh
      const now = performance.now();
      for (const q of this.uiQueue) if (now - q.at < 500) this.ui_.play(q.s);
      this.uiQueue.length = 0;
      if (this.menuApplied) this.startMusic();
    }
  }

  unlock(): Promise<void> {
    if (this.ctx.state === 'running') return Promise.resolve();
    if (this.resumePending) return this.resumePending;
    const ctx = this.ctx as AudioContext;
    if (typeof ctx.resume !== 'function') return Promise.resolve();
    // resume() may stay pending when the browser does not count the trigger as a user activation
    // (gamepad buttons); do not block callers on it, and let later calls try again.
    this.resumePending = new Promise<void>((resolve) => {
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        this.resumePending = null;
        resolve();
      };
      try {
        ctx.resume().then(finish, finish);
      } catch {
        finish();
      }
      setTimeout(finish, 300);
    });
    return this.resumePending;
  }

  // ── listener / frame update ────────────────────────────────────────────────

  setListener(camera: THREE.Camera, velocity: THREE.Vector3, seat: Seat = 0): void {
    camera.updateMatrixWorld();
    if (seat === 1) {
      listenerFromMatrix(camera.matrixWorld.elements, velocity.x, velocity.y, velocity.z, this.listener1);
      this.listener1Set = true;
    } else listenerFromMatrix(camera.matrixWorld.elements, velocity.x, velocity.y, velocity.z, this.listener);
  }

  setMirrored(on: boolean, seat: Seat = 0): void {
    (seat === 1 ? this.listener1 : this.listener).mirrored = on;
  }

  setSplit(on: boolean): void {
    if (on === this.split) return;
    this.split = on;
    // (seat 1 has to give its camera again before it is listened through)
    this.listener1Set = false;
  }

  private applyListener(): void {
    const L = this.listener;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = L.px;
      l.positionY.value = L.py;
      l.positionZ.value = L.pz;
      l.forwardX.value = L.fx;
      l.forwardY.value = L.fy;
      l.forwardZ.value = L.fz;
      l.upX.value = L.ux;
      l.upY.value = L.uy;
      l.upZ.value = L.uz;
    } else {
      const old = l as unknown as {
        setPosition(x: number, y: number, z: number): void;
        setOrientation(a: number, b: number, c: number, d: number, e: number, f: number): void;
      };
      old.setPosition(L.px, L.py, L.pz);
      old.setOrientation(L.fx, L.fy, L.fz, L.ux, L.uy, L.uz);
    }
  }

  private checkStale(): void {
    if (this.disposed || this.paused) return;
    const idle = performance.now() - this.lastUpdateAt > 600;
    if (idle && !this.stale) {
      this.stale = true;
      this.graph.setPaused(true);
      for (const c of this.cars) c.sleep();
      this.weather.sleep();
      this.wiper.sleep();
    }
  }

  /**
   * Seconds to shift the wiper's sound for the delays between the audio clock and the picture: a rendered frame reaches the eye
   * about two refreshes later, a sound scheduled now is heard outputLatency from now. (Offline contexts have neither: 0.)
   */
  /** Every car's engine voice built now (see primeCarVoices). */
  primeVoices(): void {
    for (const c of this.cars) c.prime();
  }

  private wiperLead(): number {
    if (!this.owned) return 0;
    const c = this.ctx as AudioContext;
    const out = Number.isFinite(c.outputLatency) && c.outputLatency >= 0 ? c.outputLatency : Number.isFinite(c.baseLatency) ? c.baseLatency : 0;
    return Math.min(0.12, Math.max(-0.12, WIPER_DISPLAY_LATENCY_S - Math.min(out, 0.25)));
  }

  update(dt: number): void {
    if (this.disposed) return;
    this.lastUpdateAt = performance.now();
    if (this.stale) {
      this.stale = false;
      if (!this.paused) this.graph.setPaused(false);
    }
    this.clock += dt;
    // keep trying to resume: once the page has had a real activation, resume() is allowed from anywhere
    if (this.owned && this.ctx.state !== 'running' && this.clock - this.lastResumeTry > 0.5) {
      const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (!ua || ua.hasBeenActive) {
        this.lastResumeTry = this.clock;
        void this.unlock();
      }
    }
    if (this.ctx.state !== 'running') return;
    this.applyListener();

    // level of detail for opponents
    this.aiList.length = 0;
    for (const c of this.cars) if (!c.isPlayer) this.aiList.push(c);
    const n = this.aiList.length;
    if (n > 0) {
      for (let i = 0; i < n; i++) this.lodDist[i] = this.aiList[i].distance;
      assignLod(this.lodDist, n, this.lodOut, this.lodOrder);
      for (let i = 0; i < n; i++) this.aiList[i].lod = this.lodOut[i];
    }
    // rain ambience: open or cabin mix and the windscreen follow the player's camera / speed (an open cockpit has no roof: the open mix)
    const pl = this.seatCars[0] ?? this.player;
    let interior = pl ? pl.cabin : 0;
    let speed = pl ? pl.speed : 0;
    if (this.split) {
      // two humans: half way between a cabin and the open air when one is in it, and the faster one's wind
      const a = this.seatCars[0];
      const b = this.seatCars[1];
      if (a && b) {
        interior = (a.cabin + b.cabin) * 0.5;
        speed = Math.max(a.speed, b.speed);
      }
    }
    this.weather.update(dt, interior, speed, this.paused || this.stale);
    this.wiper.update(dt);
    this.music?.tick();
  }

  // ── cars ───────────────────────────────────────────────────────────────────

  createCarSound(profile: EngineSoundProfile, isPlayer: boolean, seat: Seat = 0, openCockpit = false): CarSound {
    const c = new CarSoundImpl(this, profile, isPlayer, seat, openCockpit);
    this.cars.add(c);
    if (isPlayer) {
      this.player = c;
      this.seatCars[seat === 1 ? 1 : 0] = c;
    }
    return c;
  }

  onDispose(car: CarSoundImpl): void {
    this.cars.delete(car);
    if (car === this.seatCars[0]) this.seatCars[0] = null;
    if (car === this.seatCars[1]) this.seatCars[1] = null;
    // (with two humans, the one left is the player the rain ambience follows)
    if (car === this.player) this.player = this.seatCars[0] ?? this.seatCars[1];
  }

  // ── ui, volumes, pause, music ──────────────────────────────────────────────

  ui(sound: UiSound): void {
    if (this.disposed) return;
    if (this.ctx.state === 'running') this.ui_.play(sound);
    else {
      // remember it briefly: the same user gesture that unlocks audio often triggers the sound
      this.uiQueue.push({ s: sound, at: performance.now() });
      if (this.uiQueue.length > 3) this.uiQueue.shift();
      void this.unlock();
    }
  }

  setVolumes(v: AudioSettings): void {
    this.vols = v;
    this.graph.setVolumes(v);
    // (the Race music slider reaching 0 turns the album off, and leaving 0 brings it back; a chosen song is over then)
    if (v.raceMusic <= 0) this.endSong();
    this.applyMusic();
  }

  setPaused(p: boolean): void {
    if (p === this.paused) return;
    this.paused = p;
    // the race music drops by 10 dB under the pause menu (the cars go silent; the music stays, quieter)
    this.album?.setDucked(p);
    this.graph.setPaused(p || this.stale);
    if (p) {
      for (const c of this.cars) c.sleep();
      this.weather.sleep();
      this.wiper.sleep();
    }
  }

  private startMusic(): void {
    if (this.ctx.state !== 'running') return;
    if (!this.music) this.music = new MenuMusic(this.ctx, this.graph.musicBus);
    if (this.musicStopTimer) {
      clearTimeout(this.musicStopTimer);
      this.musicStopTimer = null;
    }
    this.music.start();
    this.graph.setMusicGate(1, 1.8);
  }

  /**
   * Rain intensity and water on the track, both 0..1 (presets: rain 0.55 / 0.75, storm 1 / 1, dry 0 / 0). The
   * ambience fades in / out over a few seconds; the tires follow the wetness smoothly. Call it whenever the
   * weather changes: at a session start, and with 0 / 0 for dry weather and the menus' attract mode.
   */
  setWeather(rain: number, wetness: number, winter = false): void {
    const w = sanitizeWeather(rain, wetness);
    // (on a winter circuit the wet is snow: the tyres do not hiss and splash, the ambience is the wind and no drops)
    this.wetness = winter ? 0 : w.wetness;
    this.weather.setSnow(winter);
    this.weather.set(w.rain);
  }

  /** Bench / debugging: a clap of thunder right now (needs rain > 0). */
  triggerThunder(distanceKm = 5, level = 1): void {
    const ev: ThunderEvent = { distanceKm, level, pan: (Math.random() * 2 - 1) * 0.6, seed: 1 + Math.floor(Math.random() * 1e9) };
    this.weather.trigger(ev);
  }

  setMusic(on: boolean): void {
    this.musicWanted = on;
    if (!on) this.endSong();
    this.applyMusic();
  }

  /** Someone is driving (a race, a time trial, free roam, a championship round, up to the way back to the menus): the album plays. */
  setDriving(on: boolean): void {
    if (on === this.driving) return;
    this.driving = on;
    if (on && this.song !== null) {
      // (a song still playing as someone drives off: the album stays on, and goes over to the shuffle)
      this.endSong();
      if (this.albumApplied) this.album?.start();
    }
    this.applyMusic();
  }

  /** The list of the albums' songs is wanted (told to the jukebox listener): it lives in the album's worker, which comes up for it. */
  openJukebox(): void {
    if (this.disposed) return;
    this.getAlbum().list();
    this.tellJukebox();
  }

  /** Play this song on the menus, and the album on from it in its own order. Not while someone drives, nor with the Race music at 0. */
  playSong(id: string): void {
    if (this.disposed || this.driving || this.vols.raceMusic <= 0 || this.album?.isFailed) return;
    this.song = id;
    if (this.albumApplied) this.album?.play(id);
    this.applyMusic();
    this.tellJukebox();
  }

  /** The chosen song stops, and the menu theme comes back. */
  stopSong(): void {
    this.endSong();
    this.applyMusic();
  }

  /** No song is chosen any more (applyMusic decides what is heard instead). */
  private endSong(): void {
    if (this.song === null) return;
    this.song = null;
    this.tellJukebox();
  }

  /** Tell `cb` the songs of the albums when they are known, and which was chosen, whenever either changes. */
  setJukeboxListener(cb: ((j: JukeboxInfo) => void) | null): void {
    this.jukeboxCb = cb;
  }

  private tellJukebox(): void {
    const a = this.album;
    const songs = a?.songs ?? [];
    this.jukeboxCb?.({ state: a?.isFailed ? 'unavailable' : songs.length ? 'ready' : 'loading', songs, playing: this.song });
  }

  /** Behind the loading screen: get the album ready without a sound, so that it starts the moment the race does. */
  primeAlbum(): void {
    if (this.disposed || this.vols.raceMusic <= 0) return;
    this.getAlbum().prime();
  }

  /** Skip to the next song of the album (a short fade). */
  skipTrack(): void {
    this.album?.skip();
  }

  /** The song being heard, or null. */
  get nowPlaying(): NowPlaying | null {
    return this.album?.track ?? null;
  }

  /** Tell `cb` when a song starts to be heard (and with null when the race music stops). */
  setAlbumListener(cb: ((np: NowPlaying | null) => void) | null): void {
    this.albumCb = cb;
  }

  private getAlbum(): AlbumPlayer {
    if (!this.album) {
      const a = new AlbumPlayer(this.ctx, this.graph.raceMusicBus, this.albumOptions);
      a.onTrack = (np) => {
        this.albumCb?.(np);
        if (np && this.song !== null && np.id !== this.song) {
          this.song = np.id; // (the album has gone on)
          this.tellJukebox();
        }
      };
      a.onSongs = () => this.tellJukebox();
      // (an album that cannot play leaves the music to the menu theme, as before there was one)
      a.onFail = () => {
        this.song = null;
        this.tellJukebox();
        this.applyMusic();
      };
      if (this.paused) a.setDucked(true);
      this.album = a;
    }
    return this.album;
  }

  /** The album plays while someone drives, or a song of it was chosen, and the Race music slider is above 0 (and it has not given up). */
  private albumWanted(): boolean {
    return (this.driving || this.song !== null) && this.vols.raceMusic > 0 && !this.album?.isFailed;
  }

  /**
   * Decide which music is heard. The album, when it is wanted; the menu theme, when the menus want it and the album is not playing
   * (so with the Race music at 0 the results screen has its theme, as it always had). Only changes are acted on, and the two fade
   * across each other (the theme's gate 1.4 s out and 1.8 s in, the album 1.5 s each way).
   */
  private applyMusic(): void {
    if (this.disposed) return;
    const album = this.albumWanted();
    const menu = this.musicWanted && !album;
    if (menu !== this.menuApplied) {
      this.menuApplied = menu;
      if (menu) {
        if (this.ctx.state === 'running') this.startMusic();
        else void this.unlock();
      } else if (this.music) {
        this.graph.setMusicGate(0, 1.4);
        const m = this.music;
        if (this.musicStopTimer) clearTimeout(this.musicStopTimer);
        this.musicStopTimer = setTimeout(() => {
          if (!this.menuApplied) m.stop();
        }, 1600);
      }
    }
    if (album !== this.albumApplied) {
      this.albumApplied = album;
      if (album) {
        if (this.song !== null) this.getAlbum().play(this.song);
        else this.getAlbum().start();
        // (the stream is built and buffered meanwhile; it is heard once the context runs)
        if (this.ctx.state !== 'running') void this.unlock();
      } else this.album?.stop();
    } else if (!album && this.vols.raceMusic <= 0) {
      // (an album that was primed behind a loading screen and then switched off before the race lets go)
      this.album?.stop();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.removeGestureHooks();
    if (this.watchdog) clearInterval(this.watchdog);
    if (this.musicStopTimer) clearTimeout(this.musicStopTimer);
    for (const c of [...this.cars]) c.dispose();
    this.weather.dispose();
    this.wiper.dispose();
    this.music?.dispose();
    this.album?.dispose();
    this.ui_.dispose();
    this.graph.dispose();
    if (this.owned) void (this.ctx as AudioContext).close().catch(() => undefined);
  }
}

export type AudioSystemInternals = AudioSystemImpl;

/** Silent stand-in used when Web Audio is unavailable: the game keeps running, just without sound. */
function createSilentAudioSystem(): AudioSystem {
  const silentCar: CarSound = { update: () => undefined, setInterior: () => undefined, dispose: () => undefined };
  return {
    unlock: () => Promise.resolve(),
    unlocked: false,
    setListener: () => undefined,
    setMirrored: () => undefined,
    setSplit: () => undefined,
    createCarSound: () => silentCar,
    ui: () => undefined,
    setVolumes: () => undefined,
    setPaused: () => undefined,
    setMusic: () => undefined,
    setWeather: () => undefined,
    update: () => undefined,
    dispose: () => undefined,
  };
}

/** The game-facing factory — exactly `CreateAudioSystem` from core/systems.ts. Never throws. */
export function createAudioSystem(v: AudioSettings): AudioSystem {
  try {
    return new AudioSystemImpl(v);
  } catch (e) {
    console.warn('[audio] Web Audio is not available; running without sound:', e);
    return createSilentAudioSystem();
  }
}

/**
 * Optional: be told when lightning strikes in a storm, so the renderer can flash the sky. `cb` is called at the flash;
 * the thunder reaches the listener `delaySeconds` later (distance / 343 m/s). Returns false when this audio system has
 * no weather (the silent fallback). The audio never needs it: thunder plays on its own every ~20-60 s in a storm.
 */
export function onLightning(audio: AudioSystem, cb: ((s: StrikeInfo) => void) | null): boolean {
  const w = (audio as Partial<AudioSystemImpl>).weather;
  if (!w) return false;
  w.onStrike = cb;
  return true;
}

/**
 * Behind a loading screen: build every car's engine voice now, and with it the one-off calibration of each engine (50-200 ms
 * on the main thread the first time a car model is heard), instead of in the first frame of the race.
 */
export function primeCarVoices(audio: AudioSystem): void {
  (audio as Partial<AudioSystemImpl>).primeVoices?.();
}

/**
 * Someone is driving (true) or is back in the menus (false): the race music (album-player.ts) plays while they drive, shuffled,
 * fading in and out, and the menu theme steps aside for it. Returns false when this audio system has no race music (the silent
 * fallback).
 */
export function setDriving(audio: AudioSystem, on: boolean): boolean {
  const a = audio as Partial<AudioSystemImpl>;
  if (!a.setDriving) return false;
  a.setDriving(on);
  return true;
}

/**
 * Behind a loading screen: build the race music's worker and worklet and render the first seconds of its first song now, silently, so
 * that setDriving(true) starts it at once. Does nothing while the Race music slider is at 0. Call it again on a restart: it is free.
 */
export function primeAlbum(audio: AudioSystem): void {
  (audio as Partial<AudioSystemImpl>).primeAlbum?.();
}

/** Skip to the next song of the race music (D-pad right, N, the pause menu), with a short fade. */
export function skipTrack(audio: AudioSystem): void {
  (audio as Partial<AudioSystemImpl>).skipTrack?.();
}

/** Be told when a song of the race music starts to be heard (with its title and genre), and with null when it stops. */
export function onAlbumTrack(audio: AudioSystem, cb: ((np: NowPlaying | null) => void) | null): boolean {
  const a = audio as Partial<AudioSystemImpl>;
  if (!a.setAlbumListener) return false;
  a.setAlbumListener(cb);
  return true;
}

/**
 * The albums on the menus (the Paddock's Music tab): be told the songs, once `openJukebox` has asked for them, and which one was chosen.
 * Returns false when this audio system has no albums (the silent fallback).
 */
export function onJukebox(audio: AudioSystem, cb: ((j: JukeboxInfo) => void) | null): boolean {
  const a = audio as Partial<AudioSystemImpl>;
  if (!a.setJukeboxListener) return false;
  a.setJukeboxListener(cb);
  return true;
}

/** Ask for the list of songs: the album's worker comes up for it (nothing is rendered) and it is told to the jukebox listener. */
export function openJukebox(audio: AudioSystem): void {
  (audio as Partial<AudioSystemImpl>).openJukebox?.();
}

/** Play this song on the menus, at the Race music level, and the album on from it; the menu theme steps aside. Ends as a session loads. */
export function playSong(audio: AudioSystem, id: string): void {
  (audio as Partial<AudioSystemImpl>).playSong?.(id);
}

/** Stop the chosen song: the menu theme comes back. */
export function stopSong(audio: AudioSystem): void {
  (audio as Partial<AudioSystemImpl>).stopSong?.();
}

/**
 * Behind a loading screen, for a race whose weather is going to change: build the rain and wiper voices now and keep them (asleep)
 * until the race is over, instead of when the rain first falls (their first build is a few tens of ms of work for the audio
 * thread: a dropout in the engines). Call with false for any race that does not need them. Returns false when this audio system
 * has no weather (the silent fallback).
 */
export function armWeather(audio: AudioSystem, on: boolean): boolean {
  const a = audio as Partial<AudioSystemImpl>;
  if (!a.weather || !a.wiper) return false;
  a.weather.arm(on);
  a.wiper.arm(on);
  return true;
}

/**
 * The cockpit wiper: call once per rendered frame, right after the frame is drawn, with the renderer's view of the blade
 * (XenoRenderSystem.wiper). While the blade is on screen the audio follows its schedule (motor, rubber swish, thunks at the
 * ends of each sweep); when it is not (another camera, no rain, a menu) or when nothing is fed for a moment, the sound fades
 * out. Returns false when this audio system has no wiper (the silent fallback).
 */
export function setWiper(audio: AudioSystem, feed: WiperFeed): boolean {
  const w = (audio as Partial<AudioSystemImpl>).wiper;
  if (!w) return false;
  w.feed(feed);
  return true;
}

// Compile-time proof that the factory matches the contract (breaks the build if either side drifts).
const contractCheck: CreateAudioSystem = createAudioSystem;
void contractCheck;

/** Internal / test factory: build the system on an existing (e.g. offline) context. `album`: stand-ins for the race music's worker and worklet. */
export function createAudioSystemOn(ctx: BaseAudioContext, v: AudioSettings, album?: AlbumPlayerOptions): AudioSystemImpl {
  return new AudioSystemImpl(v, { ctx, album });
}
