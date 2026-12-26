/**
 * The Paddock's Records tab: every best lap there is, a row for each circuit and a column for each car, in the dry or in the wet.
 * A row opens the time trial at its circuit.
 */
import type { InputFrame } from '../core/contracts';
import type { UiCtx } from './ctx';
import { h } from './dom';
import { formatLapTime } from './format';
import { recordsLine, recordsTable } from './model';
import { FocusList, type FocusRow } from './nav';
import type { PaddockPane } from './paddock-pane';
import { chevron, type Prompt } from './widgets';

export class RecordsPane implements PaddockPane {
  readonly el: HTMLElement;
  private wet = false;
  private readonly list = new FocusList(false);
  private readonly dry = h('div', 'opt', 'Dry');
  private readonly rain = h('div', 'opt', 'Wet');
  private readonly rows: { note: HTMLElement; cells: HTMLElement[] }[] = [];
  private readonly line = h('div', 'rec-line');

  constructor(private readonly ctx: UiCtx) {
    const { tracks, cars } = ctx.deps;
    const table = h('div', { cls: 'rec-table', style: { '--cars': String(cars.length) } }, h('div', 'rec-row rec-head', h('span', null, 'Circuit'), ...cars.map((c) => h('span', 'rec-car', c.name))));
    const focus: FocusRow[] = tracks.map((t, i) => {
      const note = h('em');
      const cells = cars.map(() => h('span', 'rec-t t-num'));
      const el = h('div', 'rec-row focusable', h('span', 'rec-name', h('b', null, t.name), note), ...cells);
      el.addEventListener('pointermove', (e) => {
        if ((e.movementX !== 0 || e.movementY !== 0) && this.list.focus(i)) ctx.sound('move');
      });
      el.addEventListener('click', () => {
        ctx.sound('select');
        this.open(i);
      });
      table.appendChild(el);
      this.rows.push({ note, cells });
      return {
        setFocused: (on) => el.classList.toggle('is-focus', on),
        left: () => this.setWet(false),
        right: () => this.setWet(true),
        activate: () => (this.open(i), true),
      };
    });
    this.dry.addEventListener('click', () => this.setWet(false) && ctx.sound('select'));
    this.rain.addEventListener('click', () => this.setWet(true) && ctx.sound('select'));
    this.el = h('div', 'panel chamfer edge pd-records', h('div', 'rec-top', h('span', 'rec-title', 'Best laps'), h('div', 'rec-sel', chevron('l'), h('div', 'seg', this.dry, this.rain), chevron('r'))), table, this.line);
    this.list.setRows(focus, 0);
    this.refresh();
  }

  private open(track: number): void {
    this.ctx.openSetup('timeTrial', { players: 1, trackId: this.ctx.deps.tracks[track].id });
  }

  private setWet(on: boolean): boolean {
    if (on === this.wet) return false;
    this.wet = on;
    this.refresh();
    return true;
  }

  prompts(): Prompt[] {
    return [{ action: 'navigate', label: 'Select' }, { action: 'adjust', label: 'Dry / Wet' }, { action: 'confirm', label: 'Time trial here' }];
  }

  show(): void {
    this.refresh();
  }

  refresh(): void {
    const { tracks, cars } = this.ctx.deps;
    const best = this.ctx.bestLaps;
    const table = recordsTable(best, tracks, cars, this.wet);
    table.rows.forEach((r, i) => {
      const { note, cells } = this.rows[i];
      note.textContent = r.note;
      r.times.forEach((t, k) => {
        cells[k].textContent = t === null ? '–' : formatLapTime(t);
        cells[k].classList.toggle('none', t === null);
        cells[k].classList.toggle('best', t !== null && t === r.quickest);
      });
    });
    this.dry.classList.toggle('on', !this.wet);
    this.rain.classList.toggle('on', this.wet);
    this.line.textContent = recordsLine(table, recordsTable(best, tracks, cars, !this.wet).set);
  }

  nav(n: InputFrame['nav']): void {
    const r = this.list.handle(n);
    if (r === 'moved' || r === 'changed') this.ctx.sound('move');
    else if (r === 'activated') this.ctx.sound('select');
    else if (r === 'blocked') this.ctx.sound('error');
  }
}
