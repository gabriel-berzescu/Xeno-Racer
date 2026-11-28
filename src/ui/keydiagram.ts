/**
 * A picture of the driving keys: one half of the keyboard or both, each key where it lies with its action under the legend, and
 * the keys that are held lit. The legends are the player's own layout's where the browser tells (keycaps.ts).
 *
 * The lights are the picture's own: while it listens it reads `keydown` and `keyup` on the window by physical key, whatever the
 * input system makes of them, so a key the keyboard does not report (two players holding more keys than it can read together)
 * stays dark here exactly as it does in the race. Leaving the window lets go of every key.
 */
import type { KeyboardHalf, Seat } from '../core/contracts';
import { HALF_ACTION_LABEL, HALF_ACTIONS, KEY_HALVES } from '../input/bindings';
import { clearEl, h, svg } from './dom';
import { HALF_GRID, keyCap, loadKeyCaps, onKeyCaps } from './keycaps';

/** A half to draw: whose it is (its keys light in that player's colour; nobody's: teal) and the line above it, if any. */
export interface DiagramHalf {
  half: KeyboardHalf;
  seat?: Seat | null;
  title?: string | null;
}

const ARROW_ROT: Record<string, number> = { Up: 0, Right: 90, Down: 180, Left: 270 };

/** What stands on a key: an arrow, the backspace sign, or the legend (a word is set smaller than a letter). */
function capNode(code: string): Node {
  const cap = keyCap(code);
  if (cap in ARROW_ROT) return svg('svg', { viewBox: '0 0 18 18', class: 'kd-ico' }, svg('path', { d: 'M9 3.5 L15.5 13.5 H2.5 Z', fill: 'currentColor', transform: `rotate(${ARROW_ROT[cap]} 9 9)` }));
  if (code === 'Backspace') {
    return svg(
      'svg',
      { viewBox: '0 0 26 18', class: 'kd-ico wide' },
      svg('path', { d: 'M8.5 1.5 H24.5 V16.5 H8.5 L1.5 9 Z', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
      svg('path', { d: 'M12.5 5.5 L19.5 12.5 M19.5 5.5 L12.5 12.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' }),
    );
  }
  return document.createTextNode(cap);
}

export class KeyDiagram {
  readonly el: HTMLElement;
  /** The key tiles on show, by physical key. */
  private readonly tiles = new Map<string, HTMLElement>();
  private readonly caps = new Map<string, HTMLElement>();
  private readonly held = new Set<string>();
  private listening = false;
  private sig = '';
  private readonly stopCaps: () => void;
  /** Called with the number of the picture's keys that are held, whenever it changes. */
  onHeld: ((count: number) => void) | null = null;

  /** `cls`: 'lg' for the large picture of the key check, 'sm' for the Controls pane. */
  constructor(cls = '') {
    this.el = h('div', 'kd' + (cls ? ' ' + cls : ''));
    this.stopCaps = onKeyCaps(() => this.relabel());
  }

  /** Draw these halves (nothing is rebuilt when they are the ones on show). */
  show(halves: readonly DiagramHalf[]): void {
    const sig = halves.map((d) => `${d.half}:${d.seat ?? '-'}:${d.title ?? ''}`).join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    clearEl(this.el);
    this.tiles.clear();
    this.caps.clear();
    this.el.classList.toggle('both', halves.length > 1);
    for (const d of halves) this.el.appendChild(this.buildHalf(d));
    for (const code of this.held) this.tiles.get(code)?.classList.add('lit');
    this.report();
  }

  private buildHalf(d: DiagramHalf): HTMLElement {
    const grid = HALF_GRID[d.half];
    const cols = Array.from({ length: grid.cols }, (_, c) => (c === grid.spacer ? 'calc(var(--kw) * 0.4)' : 'var(--kw)')).join(' ');
    const keys = h('div', { cls: 'kd-grid', style: { 'grid-template-columns': cols } });
    for (const action of HALF_ACTIONS) {
      const code = KEY_HALVES[d.half][action];
      const at = grid.keys[action];
      const cap = h('span', 'kd-cap');
      const tile = h('div', { cls: 'kd-key', style: { 'grid-column': `${at.c + 1} / span ${at.w}`, 'grid-row': String(at.r + 1) } }, cap, h('span', 'kd-act', HALF_ACTION_LABEL[action]));
      this.tiles.set(code, tile);
      this.caps.set(code, cap);
      this.setCap(code, cap);
      keys.appendChild(tile);
    }
    return h('div', `kd-half kd-${d.half}` + (d.seat === 0 || d.seat === 1 ? ' s' + d.seat : ''), d.title ? h('div', 'kd-t', d.title) : null, keys);
  }

  private setCap(code: string, cap: HTMLElement): void {
    const node = capNode(code);
    cap.replaceChildren(node);
    cap.classList.toggle('word', node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').length > 2);
  }

  /** The legends changed (the layout's map arrived). */
  private relabel(): void {
    for (const [code, cap] of this.caps) this.setCap(code, cap);
  }

  /** Start or stop reading the keyboard. Stopping lets go of every key. */
  listen(on: boolean): void {
    if (on === this.listening) return;
    this.listening = on;
    if (on) {
      loadKeyCaps();
      window.addEventListener('keydown', this.onDown, true);
      window.addEventListener('keyup', this.onUp, true);
      window.addEventListener('blur', this.onBlur);
    } else {
      window.removeEventListener('keydown', this.onDown, true);
      window.removeEventListener('keyup', this.onUp, true);
      window.removeEventListener('blur', this.onBlur);
      this.clear();
    }
  }

  /** How many of the picture's keys are held. */
  get count(): number {
    let n = 0;
    for (const code of this.held) if (this.tiles.has(code)) n++;
    return n;
  }

  dispose(): void {
    this.listen(false);
    this.stopCaps();
  }

  private readonly onDown = (e: KeyboardEvent): void => {
    // (a repeat counts: a key that was already down when the picture began to listen lights with its first repeat)
    if (!e.code || this.held.has(e.code)) return;
    this.held.add(e.code);
    this.tiles.get(e.code)?.classList.add('lit');
    this.report();
  };

  private readonly onUp = (e: KeyboardEvent): void => {
    if (!e.code || !this.held.delete(e.code)) return;
    this.tiles.get(e.code)?.classList.remove('lit');
    this.report();
  };

  private readonly onBlur = (): void => this.clear();

  private clear(): void {
    if (this.held.size === 0) return;
    this.held.clear();
    for (const t of this.tiles.values()) t.classList.remove('lit');
    this.report();
  }

  private lastCount = -1;
  private report(): void {
    const n = this.count;
    if (n === this.lastCount) return;
    this.lastCount = n;
    this.onHeld?.(n);
  }
}
