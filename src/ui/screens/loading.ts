import type { ScreenId } from '../../core/systems';
import type { UiCtx } from '../ctx';
import { clearEl, h } from '../dom';
import { formatConditions, formatLength, lapsLabel } from '../format';
import { TrackPic } from '../trackpics';
import { BaseScreen } from './base';

export const LOADING_TIPS: readonly string[] = [
  'Brake in a straight line, then ease off the brakes as you turn in. The front tires can only do one job at a time.',
  'The right trigger is analog. Squeeze the throttle out of slow corners instead of stamping on it.',
  'Cold tires grip far less. Weave gently on the formation lap to build some heat.',
  'Press D-pad down (or T) for live telemetry: tire temperatures, load, and the g-circle.',
  'Not your song? D-pad right (or N) skips to the next track of the race music. Settings, Audio sets its volume, and 0 turns it off.',
  'In a rear-drive car, lifting off mid-corner shifts weight forward and can make the rear step out. Be smooth.',
  'Look through the corner, not at the wall. The car follows your eyes.',
  'Curbs are fast but they unsettle the car. Use the flat ones, avoid the tall ones.',
  'Rain, dusk and night change grip and visibility. Try the same track at a different time of day.',
  'When rain is on the way the track does not wet at once: it takes a lap or two. The first drops are your cue to brake earlier and keep off the kerbs.',
  'Stability control is a safety net, not a crutch. Turn it down as your confidence grows.',
  'Hold RS in (or V) to look behind you before defending a position.',
  'Set a lap in Time Trial first. Your best lap becomes the delta on the HUD in every session.',
  'Downforce makes a car faster the faster it goes. Trust the prototype through the quick corners.',
];

/** Shown first on the loading screen of a championship round (mixed in with the general ones). */
export const CHAMPIONSHIP_TIPS: readonly string[] = [
  'Every point counts. A clean finish in the top ten beats a risky move that ends in the wall.',
  'The quickest lap of a race is worth a bonus point, but only if you finish in the points.',
  'From round 2 the grid is set by the standings: points earned now buy a better start later.',
  'The night and wet rounds are where a season is won. Brake earlier, stay off the kerbs and be smooth.',
  'Quit to the menu and the round does not count, but your season is saved. Pick it up from the Championship entry.',
];

/** Shown first on the loading screen of a split-screen race. */
export const SPLIT_TIPS: readonly string[] = [
  'Split screen: Y on a controller, or the camera key of your side of the keyboard, changes your own camera. Each player has their own HUD, lap timer and rain on the glass.',
  'Either player can pause: Start on a controller, Esc or P on the keyboard. A controller that pauses takes the menu with it, and if one comes out, the race waits for it.',
  'Two on one keyboard: one side each, the keys under the left hand and the arrows with the keys round them. Settings, Controls shows every key.',
  'Pull up beside each other on the grid: the HUD edge glows amber, then red, while a car is alongside you.',
];

export class LoadingScreen extends BaseScreen {
  readonly id = 'loading' as const;
  private readonly kicker = h('div', 'kicker', 'LOADING');
  private readonly name = h('h1', 'load-name');
  private readonly place = h('div', 'load-place');
  private readonly facts = h('div', 'load-facts');
  /** One pip per round of a championship: done, this one, still to come. */
  private readonly rounds = h('div', 'load-rounds');
  private readonly label = h('div', 'load-label');
  private readonly pctEl = h('div', 'load-pct');
  private readonly fill = h('i');
  private readonly tip = h('div', 'load-tip');
  private readonly tipWrap = h('div', 'load-tipwrap', h('div', 'load-tipk', 'DRIVING TIP'), this.tip);
  private timer = 0;
  private tipIndex = 0;
  private tips: readonly string[] = LOADING_TIPS;
  private fraction = 0;
  private glow = h('div', 'load-glow');
  /** The circuit's picture, full-bleed under a scrim of its own; without one the screen is the plain dark it always was. */
  private readonly pic = new TrackPic((has) => this.el.classList.toggle('has-pic', has));
  private picOf: string | null = null;

  constructor(ctx: UiCtx) {
    super(ctx, 'loading');
    this.el.append(
      h('div', 'load-bg'),
      h('div', 'load-pic', this.pic.el),
      this.glow,
      h('div', 'load-stripes'),
      h('div', 'scrim scrim-vignette'),
      h('div', 'load-head', this.kicker, this.name, this.place, this.facts, this.rounds),
      this.tipWrap,
      h('div', 'load-bar', h('div', 'load-meta', this.label, this.pctEl), h('div', 'load-track', this.fill)),
    );
    this.set(0, 'Preparing');
  }

  set(fraction: number, label: string): void {
    this.fraction = Math.min(1, Math.max(0, fraction));
    this.fill.style.transform = `scaleX(${this.fraction})`;
    this.pctEl.textContent = Math.round(this.fraction * 100) + '%';
    this.label.textContent = label;
  }

  private showTip(): void {
    this.tipWrap.classList.remove('show');
    window.setTimeout(() => {
      this.tip.textContent = this.tips[this.tipIndex % this.tips.length];
      this.tipIndex++;
      this.tipWrap.classList.add('show');
    }, 280);
  }

  enter(_from: ScreenId): void {
    const cfg = this.ctx.lastConfig;
    const track = cfg ? this.ctx.deps.tracks.find((t) => t.id === cfg.trackId) : undefined;
    const nm = track?.name ?? 'Xeno-Racer';
    this.name.textContent = nm;
    this.name.classList.toggle('long', nm.length > 14 && nm.length <= 22);
    this.name.classList.toggle('xlong', nm.length > 22);
    this.place.textContent = track?.location ?? '';
    const ch = cfg?.championship;
    const duo = cfg?.player2 ? `${cfg.livery?.driver || 'You'} vs ${cfg.player2.livery?.driver || 'Player 2'}` : null;
    this.kicker.textContent = ch ? `${ch.name}  ·  Round ${ch.round} / ${ch.rounds}` : duo ? `Split screen  ·  ${duo}` : 'LOADING';
    this.facts.textContent = track
      ? ch && cfg
        ? `${formatLength(track.lengthHint, this.ctx.settings.units)}  ·  ${lapsLabel(cfg.laps)}  ·  ${formatConditions(cfg.environment, cfg.forecast, track.winter)}`
        : `${formatLength(track.lengthHint, this.ctx.settings.units)}  ·  ${cfg?.mode === 'race' ? cfg.laps + (cfg.laps === 1 ? ' lap' : ' laps') : cfg?.mode === 'timeTrial' ? 'Time trial' : 'Free roam'}${cfg?.forecast ? '  ·  ' + formatConditions(cfg.environment, cfg.forecast, track.winter) : ''}`
      : '';
    clearEl(this.rounds);
    this.rounds.style.display = ch ? '' : 'none';
    if (ch) for (let i = 1; i <= ch.rounds; i++) this.rounds.appendChild(h('i', i < ch.round ? 'done' : i === ch.round ? 'now' : null));
    this.glow.style.setProperty('--accent', track?.color ?? '#16e0bd');
    const id = track?.id ?? null;
    if (id !== this.picOf) {
      // (the last race's circuit does not fade into this one's)
      this.picOf = id;
      this.el.classList.remove('has-pic');
      this.pic.clear();
      if (id !== null) this.pic.show(id);
    }
    // a championship round leads with its own advice
    this.tips = ch ? [...CHAMPIONSHIP_TIPS, ...LOADING_TIPS] : duo ? [...SPLIT_TIPS, ...LOADING_TIPS] : LOADING_TIPS;
    this.tipIndex = ch ? Math.floor(Math.random() * CHAMPIONSHIP_TIPS.length) : duo ? Math.floor(Math.random() * SPLIT_TIPS.length) : Math.floor(Math.random() * this.tips.length);
    this.tip.textContent = this.tips[this.tipIndex % this.tips.length];
    this.tipIndex++;
    this.tipWrap.classList.add('show');
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => this.showTip(), 5200);
  }

  leave(): void {
    window.clearInterval(this.timer);
  }

  dispose(): void {
    window.clearInterval(this.timer);
  }
}
